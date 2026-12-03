/**
 * §22B — Shortage comparison tests.
 *
 * Part 1: deterministic unit tests against synthetic snapshots
 * (diffSnapshots is pure). Part 2: live assertions on the real
 * Nov 21 vs Nov 17 diff, including the two plan assertions:
 *   - disappearance is never "resolved"
 *   - newly observed is never "newly reported"
 *
 * Run: npx tsx tests/test-comparison.ts
 */
import { diffSnapshots, type ChangeReport } from "../src/comparison.js";
import { compareLatest } from "../src/comparison.js";
import { check, summary } from "./helpers.js";
import type { LoadedSnapshot, ShortageEvent } from "../src/data.js";

function ev(partial: Partial<ShortageEvent> & { event_id: string; generic_name: string }): ShortageEvent {
  return { status: "currently_in_shortage", ...partial };
}

function snap(dirName: string, date: string, events: ShortageEvent[]): LoadedSnapshot {
  return {
    ok: true,
    dirName,
    fellBackFrom: null,
    snapshot: { asset_id: "GA-01", snapshot_date: date, prior_snapshot_date: "2026-11-02", sources: [] },
    events,
    warnings: [],
    verifiedAt: "2026-11-22T00:00:00.000Z",
  };
}

function main() {
  console.log("== §22B comparison tests (synthetic) ==");
  const prev = snap("2026-11-17", "2026-11-17", [
    ev({ event_id: "GA01-drug-a", generic_name: "Drug A Injection", dosage_form: "Injection", first_posted_date: "2024-01-01", last_update_date: "2026-11-10", presentation_count: 5 }),
    ev({ event_id: "GA01-drug-b", generic_name: "Drug B Tablet", dosage_form: "Tablet", first_posted_date: "2024-02-01", last_update_date: "2026-11-10", presentation_count: 3 }),
    ev({ event_id: "GA01-drug-c", generic_name: "Drug C Injection", dosage_form: "Injection", first_posted_date: "2024-03-01", last_update_date: "2026-11-10", presentation_count: 2 }),
    ev({ event_id: "GA01-drug-d", generic_name: "Drug D Tablet", dosage_form: "Tablet", first_posted_date: "2024-04-01", last_update_date: "2026-11-10", presentation_count: 1 }),
    ev({ event_id: "GA01-drug-e", generic_name: "Drug E Injection", dosage_form: "Injection", first_posted_date: "2024-05-01", last_update_date: "2026-11-10", presentation_count: 4, status: "to_be_discontinued" }),
    ev({ event_id: "GA01-drug-f", generic_name: "Drug F Tablet", dosage_form: "Tablet", first_posted_date: "2024-06-01", last_update_date: "2026-11-10", presentation_count: 2 }),
    ev({ event_id: "GA01-drug-g", generic_name: "Drug G Injection", dosage_form: "Injection", first_posted_date: "2024-07-01", last_update_date: "2026-11-10", presentation_count: 7 }),
    // K: presentation-status value added (same status field, same dates/count)
    ev({ event_id: "GA01-drug-k", generic_name: "Drug K Injection", dosage_form: "Injection", first_posted_date: "2024-08-01", last_update_date: "2026-11-10", presentation_count: 2, presentation_statuses: ["currently_in_shortage"] }),
    // L: presentation-status value removed
    ev({ event_id: "GA01-drug-l", generic_name: "Drug L Tablet", dosage_form: "Tablet", first_posted_date: "2024-09-01", last_update_date: "2026-11-10", presentation_count: 3, presentation_statuses: ["currently_in_shortage", "to_be_discontinued"] }),
    // I: ONLY the stated shortage reason changed
    ev({ event_id: "GA01-drug-i", generic_name: "Drug I Injection", dosage_form: "Injection", first_posted_date: "2024-10-01", last_update_date: "2026-11-10", presentation_count: 2, presentation_statuses: ["currently_in_shortage"], shortage_reason: "Other" }),
    // J: ONLY the sole-source flag changed
    ev({ event_id: "GA01-drug-j", generic_name: "Drug J Tablet", dosage_form: "Tablet", first_posted_date: "2024-11-01", last_update_date: "2026-11-10", presentation_count: 2, presentation_statuses: ["currently_in_shortage"], sole_source_stated: false }),
  ]);
  const curr = snap("2026-11-21", "2026-11-21", [
    // A: unchanged
    ev({ event_id: "GA01-drug-a", generic_name: "Drug A Injection", dosage_form: "Injection", first_posted_date: "2024-01-01", last_update_date: "2026-11-10", presentation_count: 5 }),
    // B: status change to to_be_discontinued
    ev({ event_id: "GA01-drug-b", generic_name: "Drug B Tablet", dosage_form: "Tablet", first_posted_date: "2024-02-01", last_update_date: "2026-11-19", presentation_count: 3, status: "to_be_discontinued" }),
    // C: resolved (source says so)
    ev({ event_id: "GA01-drug-c", generic_name: "Drug C Injection", dosage_form: "Injection", first_posted_date: "2024-03-01", last_update_date: "2026-11-20", presentation_count: 2, status: "resolved", resolved_date: "2026-11-20" }),
    // D: gone — removed, NOT resolved
    // E: updated (presentation count changed, same status)
    ev({ event_id: "GA01-drug-e", generic_name: "Drug E Injection", dosage_form: "Injection", first_posted_date: "2024-05-01", last_update_date: "2026-11-18", presentation_count: 6, status: "to_be_discontinued" }),
    // F: newly observed
    // G: re-identified under a new id (same drug+form) — uncertain
    ev({ event_id: "GA01-drug-g2", generic_name: "Drug G Injection", dosage_form: "Injection", first_posted_date: "2024-07-01", last_update_date: "2026-11-19", presentation_count: 7 }),
    // H: brand-new event, no prior twin
    ev({ event_id: "GA01-drug-h", generic_name: "Drug H Injection", dosage_form: "Injection", first_posted_date: "2026-11-18", last_update_date: "2026-11-18", presentation_count: 1 }),
    // K: status value added to the set
    ev({ event_id: "GA01-drug-k", generic_name: "Drug K Injection", dosage_form: "Injection", first_posted_date: "2024-08-01", last_update_date: "2026-11-10", presentation_count: 2, presentation_statuses: ["currently_in_shortage", "to_be_discontinued"] }),
    // L: status value removed from the set
    ev({ event_id: "GA01-drug-l", generic_name: "Drug L Tablet", dosage_form: "Tablet", first_posted_date: "2024-09-01", last_update_date: "2026-11-10", presentation_count: 3, presentation_statuses: ["currently_in_shortage"] }),
    // I: reason changed, nothing else
    ev({ event_id: "GA01-drug-i", generic_name: "Drug I Injection", dosage_form: "Injection", first_posted_date: "2024-10-01", last_update_date: "2026-11-10", presentation_count: 2, presentation_statuses: ["currently_in_shortage"], shortage_reason: "Demand increase for the drug" }),
    // J: sole-source flag changed, nothing else
    ev({ event_id: "GA01-drug-j", generic_name: "Drug J Tablet", dosage_form: "Tablet", first_posted_date: "2024-11-01", last_update_date: "2026-11-10", presentation_count: 2, presentation_statuses: ["currently_in_shortage"], sole_source_stated: true }),
  ]);
  const r: ChangeReport = diffSnapshots(curr, prev);

  check("B1 newly observed detected (H + re-identified G2)", r.counts.newly_observed === 2 && r.newly_observed.some((e) => e.event_id === "GA01-drug-h") && r.newly_observed.some((e) => e.event_id === "GA01-drug-g2"), `got ${r.counts.newly_observed}`);
  check("B2 status change detected (B)", r.status_changes.length === 1 && r.status_changes[0].event_id === "GA01-drug-b");
  check("B3 resolved detected only when source says so (C)", r.resolved.length === 1 && r.resolved[0].event_id === "GA01-drug-c");
  check("B4 disappearance is 'removed', NOT resolved (D, F, G by id)", r.removed.length === 3 && r.removed.some((e) => e.event_id === "GA01-drug-d") && r.removed.some((e) => e.event_id === "GA01-drug-f") && !r.resolved.some((e) => e.event_id === "GA01-drug-d") && !r.resolved.some((e) => e.event_id === "GA01-drug-f"));
  check("B5 updated events detected (E, I, J, K, L)", r.updated.length === 5 && ["GA01-drug-e", "GA01-drug-i", "GA01-drug-j", "GA01-drug-k", "GA01-drug-l"].every((id) => r.updated.some((u) => u.event_id === id)), `got ${r.updated.length}`);
  check("B6 identifier change flagged uncertain (G)", r.uncertain.length === 1 && r.uncertain[0].generic_name === "Drug G Injection");
  check("B7 unchanged event (A) appears nowhere", !r.newly_observed.some((e) => e.event_id === "GA01-drug-a") && !r.updated.some((e) => e.event_id === "GA01-drug-a"));
  check("B8 headline uses 'newly observed' + 'no longer present'", r.headline_change.includes("newly observed") && r.headline_change.includes("no longer present"), r.headline_change);
  check("B9 methodology names event_id matching", r.methodology.includes("event_id"));
  check("B10 limitations disclose the interpretation rules", r.limitations.some((l) => l.includes("not as resolved")) && r.limitations.some((l) => l.includes("not mean the shortage was newly reported")));
  check("B11 comparison dates are the dated dirs", r.current_date === "2026-11-21" && r.previous_date === "2026-11-17");
  const upd = (id: string) => r.updated.find((u) => u.event_id === id);
  check("B12 presentation-status value added names the value (K)", upd("GA01-drug-k")?.changes.some((c) => c === "presentation status added: to_be_discontinued") === true, JSON.stringify(upd("GA01-drug-k")?.changes));
  check("B13 presentation-status value removed names the value (L)", upd("GA01-drug-l")?.changes.some((c) => c === "presentation status removed: to_be_discontinued") === true, JSON.stringify(upd("GA01-drug-l")?.changes));
  check("B14 presentation-count change is before→after (E)", upd("GA01-drug-e")?.changes.some((c) => c === "presentations 4 → 6") === true, JSON.stringify(upd("GA01-drug-e")?.changes));
  check("B15 shortage-reason change is quoted before→after (I)", upd("GA01-drug-i")?.changes.some((c) => c === 'shortage reason "Other" → "Demand increase for the drug"') === true, JSON.stringify(upd("GA01-drug-i")?.changes));
  check("B16 sole-source change is yes/no (J)", upd("GA01-drug-j")?.changes.some((c) => c === "sole source stated no → yes") === true, JSON.stringify(upd("GA01-drug-j")?.changes));
  check("B17 status-value changes never claim per-presentation identities", r.limitations.some((l) => l.includes("distinct status values")));

  console.log("\n== §22B comparison tests (live Nov 30 vs Nov 23) ==");
  const live = compareLatest();
  check("B18 live comparison available", live !== null);
  if (live) {
    check("B19 live: 3 newly observed", live.counts.newly_observed === 3, `got ${live.counts.newly_observed}`);
    check("B20 live: 4 no longer present", live.counts.removed === 4, `got ${live.counts.removed}`);
    check("B21 live: 0 resolved (none disappeared into resolved)", live.counts.resolved === 0);
    check("B22 live: no removed event is classified resolved", live.removed.every((e) => !live.resolved.some((x) => x.event_id === e.event_id)));
    check("B23 live: newly observed are never called 'newly reported'", !live.headline_change.includes("newly reported") && !JSON.stringify(live.newly_observed).includes("newly reported"));
    check("B24 live: previous date is the dated dir, not prior_snapshot_date", live.previous_date === "2026-11-23");
    // v1.2: the deepened diff surfaces records the v1.1 diff missed —
    // reason-only changes with no date/count/status change. In the
    // Nov 30 vs Nov 23 pair all 14 updates are reason changes;
    // Promethazine's stated reason moved "Demand increase for the
    // drug" → "Other" (it moved the other way in the Nov 21 pair).
    check("B25 live: 14 updated (v1.2 deepened diff)", live.counts.updated === 14, `got ${live.counts.updated}`);
    const prom = live.updated.find((u) => u.event_id === "GA01-promethazine-hydrochloride-injection");
    check("B26 live: Promethazine updated by reason change alone", prom?.changes.some((c) => c === 'shortage reason "Demand increase for the drug" → "Other"') === true, JSON.stringify(prom?.changes));
    // No record in this pair has a presentation-status change (B12/B13
    // cover that mechanism synthetically); spot-check the opposite
    // reason direction instead — Carboplatin moved "Other" →
    // "Demand increase for the drug".
    const carbo = live.updated.find((u) => u.generic_name === "Carboplatin Injection");
    check("B27 live: Carboplatin updated by reason change (opposite direction)", carbo?.changes.some((c) => c === 'shortage reason "Other" → "Demand increase for the drug"') === true, JSON.stringify(carbo?.changes));
  }
  summary("§22B comparison tests");
}

main();
