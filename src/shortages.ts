/**
 * Pearls | ShortageSignal — the three data tools (Phase 3, plan §12).
 *
 * Answer first (plan §9 Principle 1): the text starts with the answer,
 * never with a repeat of the user's question. No "heard" block, no
 * persona. Every answer carries the snapshot date, the sources, and
 * the "research context, not clinical guidance" line.
 *
 * Summary results and individual records only: capped matches,
 * totals, headline change, one teaser flag, method line. The tools
 * do not return the complete dataset.
 *
 * Not-found is "not in this snapshot", never "not in shortage".
 * Ambiguity (several drugs match one name) asks ONE clarifying
 * question and lists the candidates — it never picks the first match.
 */

import { compareLatest, type ChangeReport } from "./comparison.js";
import {
  ensureSnapshot,
  isStale,
  snapshotFooter,
  sourceList,
  totalsBlock,
  type LoadedSnapshot,
  type ShortageEvent,
} from "./data.js";
import {
  attestationStatement,
  evidenceForAmbiguous,
  evidenceForDrug,
  evidenceForNotFound,
  evidenceForSearch,
  evidenceForSnapshot,
  type EvidenceRecord,
} from "./evidence.js";
import { DISCLAIMER, STATUS_LABELS, type ShortageStatus } from "./pearls.js";

export const MAX_RESULTS = 10;

export interface ToolResult {
  success: boolean;
  /** True when the tool could not produce its declared output at all
   *  (snapshot files unreadable). The server returns this as an MCP
   *  error result, which skips output-schema validation. */
  isError?: boolean;
  text: string;
  structured: Record<string, unknown>;
}

function unavailable(): ToolResult {
  const text =
    "The shortage snapshot isn't available right now — the snapshot files could not be read. Nothing was looked up. Try again in a bit.";
  return {
    success: false,
    isError: true,
    text,
    structured: {
      // Full common shape with safe defaults, so the tool's output
      // schema validates identically on the success and error paths.
      kind: "shortage_unavailable",
      success: false,
      error: text,
      snapshot_date: null,
      fell_back_from: null,
      sources: [],
      disclaimer: DISCLAIMER,
      stale: false,
      headline_change: null,
      comparison: null,
      // No snapshot was read, so there is nothing to attest from.
      // Evidence is null (not fabricated) and the error text says so.
      evidence: null,
    },
  };
}

function commonFields(
  snapshotDate: string,
  fellBackFrom: string | null,
  snapshot: { sources: Array<{ source_id: string; source_name: string; source_url?: string }> },
  change: ChangeReport | null,
  stale: boolean,
  evidence: EvidenceRecord
) {
  return {
    snapshot_date: snapshotDate,
    fell_back_from: fellBackFrom,
    sources: sourceList(snapshot as never),
    disclaimer: DISCLAIMER,
    stale,
    headline_change: change ? change.headline_change : null,
    comparison: change
      ? {
          previous_date: change.previous_date,
          counts: change.counts,
          methodology: change.methodology,
          limitations: change.limitations,
        }
      : null,
    evidence,
  };
}

/** Attestation line appended to every text answer, before the footer. */
function withAttestation(body: string, ev: EvidenceRecord, footer: string): string {
  return `${body}\n\n${attestationStatement(ev)}\n\n${footer}`;
}

function eventLine(e: ShortageEvent): string {
  return `- ${e.generic_name} (${e.dosage_form || "form not listed"}) — ${STATUS_LABELS[e.status as ShortageStatus] || e.status}, ${e.presentation_count ?? "?"} presentations, first posted ${e.first_posted_date || "date not listed"}`;
}

export function searchShortages(query: string, status?: string): ToolResult {
  const snap = ensureSnapshot();
  if (!snap.ok) return unavailable();
  const q = query.trim().toLowerCase();
  let matches = snap.events.filter((e) => e.generic_name.toLowerCase().includes(q));
  if (status) matches = matches.filter((e) => e.status === status);
  const total = matches.length;
  const results = matches.slice(0, MAX_RESULTS);
  const change = compareLatest();
  if (total === 0) {
    const ev = evidenceForNotFound(snap, query, snap.events.length);
    const common = commonFields(
      snap.snapshot.snapshot_date,
      snap.fellBackFrom,
      snap.snapshot,
      change,
      isStale(snap.snapshot.snapshot_date),
      ev
    );
    const body =
      `"${query}" is not in this snapshot (${snap.snapshot.snapshot_date}). ` +
      `That does not mean the drug is not in shortage — this snapshot covers the drugs in the weekly GA-01 pull only.`;
    const text = withAttestation(body, ev, snapshotFooter(snap.snapshot, snap.fellBackFrom));
    return {
      success: true,
      text,
      structured: {
        kind: "shortage_search",
        success: true,
        ...common,
        query,
        status_filter: status || null,
        count: 0,
        total_matching: 0,
        results: [],
        found: false,
      },
    };
  }
  const ev = evidenceForSearch(snap, query, matches, status);
  const common = commonFields(
    snap.snapshot.snapshot_date,
    snap.fellBackFrom,
    snap.snapshot,
    change,
    isStale(snap.snapshot.snapshot_date),
    ev
  );
  const lines = results.map(eventLine).join("\n");
  const more =
    total > results.length
      ? `\nShowing ${results.length} of ${total} matching — the full list is in the Pearls Digest.`
      : "";
  const body =
    `${total} matching shortage event${total === 1 ? "" : "s"} in the ${snap.snapshot.snapshot_date} snapshot:\n${lines}${more}`;
  const text = withAttestation(body, ev, snapshotFooter(snap.snapshot, snap.fellBackFrom));
  return {
    success: true,
    text,
    structured: {
      kind: "shortage_search",
      success: true,
      ...common,
      query,
      status_filter: status || null,
      count: results.length,
      total_matching: total,
      results,
      found: true,
    },
  };
}

export function getDrugShortageRecord(genericName: string): ToolResult {
  const snap = ensureSnapshot();
  if (!snap.ok) return unavailable();
  const name = genericName.trim().toLowerCase();
  const exact = snap.events.filter((e) => e.generic_name.toLowerCase() === name);
  const matches =
    exact.length > 0
      ? exact
      : snap.events.filter((e) => e.generic_name.toLowerCase().includes(name));
  const change = compareLatest();
  if (matches.length === 0) {
    const ev = evidenceForNotFound(snap, genericName, snap.events.length);
    const common = commonFields(
      snap.snapshot.snapshot_date,
      snap.fellBackFrom,
      snap.snapshot,
      change,
      isStale(snap.snapshot.snapshot_date),
      ev
    );
    const body =
      `"${genericName}" is not in this snapshot (${snap.snapshot.snapshot_date}). ` +
      `That does not mean the drug is not in shortage — this snapshot covers the drugs in the weekly GA-01 pull only.`;
    const text = withAttestation(body, ev, snapshotFooter(snap.snapshot, snap.fellBackFrom));
    return {
      success: true,
      text,
      structured: {
        kind: "shortage_drug",
        success: true,
        ...common,
        generic_name: genericName,
        found: false,
      },
    };
  }
  if (matches.length > 1) {
    // Ambiguity: never pick the first match. One clarifying question.
    const ev = evidenceForAmbiguous(snap, genericName, matches);
    const common = commonFields(
      snap.snapshot.snapshot_date,
      snap.fellBackFrom,
      snap.snapshot,
      change,
      isStale(snap.snapshot.snapshot_date),
      ev
    );
    const candidates = matches
      .slice(0, MAX_RESULTS)
      .map((e) => `- ${e.generic_name} (${e.dosage_form || "form not listed"})`)
      .join("\n");
    const body =
      `"${genericName}" matches ${matches.length} shortage records. Which one did you mean?\n${candidates}`;
    const text = withAttestation(body, ev, snapshotFooter(snap.snapshot, snap.fellBackFrom));
    return {
      success: true,
      text,
      structured: {
        kind: "shortage_drug",
        success: true,
        ...common,
        generic_name: genericName,
        found: false,
        ambiguous: true,
        candidates: matches.slice(0, MAX_RESULTS).map((e) => ({
          event_id: e.event_id,
          generic_name: e.generic_name,
          dosage_form: e.dosage_form,
          status: e.status,
        })),
        clarifying_question: "Which of these records did you mean?",
      },
    };
  }
  const event = matches[0];
  return drugFoundResult(snap, event, genericName, change);
}

/** One record, looked up by stable event_id (v1.2.1: the render tool
 *  re-serves by id so a card can never render a half-copied record).
 *  Same ToolResult shape as getDrugShortageRecord's found path. */
export function getDrugShortageById(eventId: string): ToolResult {
  const snap = ensureSnapshot();
  if (!snap.ok) return unavailable();
  const event = snap.events.find((e) => e.event_id === eventId);
  const change = compareLatest();
  if (!event) {
    const ev = evidenceForNotFound(snap, eventId, snap.events.length);
    const common = commonFields(
      snap.snapshot.snapshot_date,
      snap.fellBackFrom,
      snap.snapshot,
      change,
      isStale(snap.snapshot.snapshot_date),
      ev
    );
    const body =
      `Record "${eventId}" is not in this snapshot (${snap.snapshot.snapshot_date}). ` +
      `That does not mean the drug is not in shortage — this snapshot covers the drugs in the weekly GA-01 pull only.`;
    const text = withAttestation(body, ev, snapshotFooter(snap.snapshot, snap.fellBackFrom));
    return {
      success: true,
      text,
      structured: {
        kind: "shortage_drug",
        success: true,
        ...common,
        generic_name: eventId,
        found: false,
      },
    };
  }
  return drugFoundResult(snap, event, event.generic_name, change);
}

/** The found path shared by getDrugShortageRecord and
 *  getDrugShortageById: the full validated event + evidence, exactly
 *  as the data tool returns it. The render tool re-serves this shape. */
function drugFoundResult(
  snap: LoadedSnapshot,
  event: ShortageEvent,
  genericName: string,
  change: ChangeReport | null
): ToolResult {
  const ev = evidenceForDrug(snap, event);
  const common = commonFields(
    snap.snapshot.snapshot_date,
    snap.fellBackFrom,
    snap.snapshot,
    change,
    isStale(snap.snapshot.snapshot_date),
    ev
  );
  const body =
    `${event.generic_name} (${event.dosage_form || "form not listed"}) — ${STATUS_LABELS[event.status as ShortageStatus] || event.status}.\n` +
    `Presentations: ${event.presentation_count ?? "not listed"} · First posted: ${event.first_posted_date || "not listed"} · Last update: ${event.last_update_date || "not listed"}` +
    (event.shortage_reason ? `\nShortage reason (as reported): ${event.shortage_reason}` : "") +
    (event.resolved_date ? `\nResolved: ${event.resolved_date}` : "");
  const text = withAttestation(body, ev, snapshotFooter(snap.snapshot, snap.fellBackFrom));
  return {
    success: true,
    text,
    structured: {
      kind: "shortage_drug",
      success: true,
      ...common,
      generic_name: genericName,
      found: true,
      event,
    },
  };
}

export function getShortageSnapshot(): ToolResult {
  const snap = ensureSnapshot();
  if (!snap.ok) return unavailable();
  const totals = totalsBlock(snap.snapshot, snap.events);
  const change = compareLatest();
  const ev = evidenceForSnapshot(
    snap,
    totals.event_count,
    change ? change.limitations : []
  );
  const common = commonFields(
    snap.snapshot.snapshot_date,
    snap.fellBackFrom,
    snap.snapshot,
    change,
    isStale(snap.snapshot.snapshot_date),
    ev
  );

  const fda = totals.fda;
  const fdaLine = fda
    ? `openFDA: ${fda.event_count ?? "?"} events (${fda.by_status?.currently_in_shortage ?? "?"} currently in shortage, ${fda.by_status?.to_be_discontinued ?? "?"} to be discontinued, ${fda.by_status?.resolved ?? "?"} resolved), ${fda.presentation_count ?? "?"} presentations across ${fda.total_records ?? "?"} records.`
    : "openFDA: no totals in this snapshot.";
  const ashp = totals.ashp;
  const ashpLine =
    ashp && ashp.active_count !== null && ashp.active_count !== undefined
      ? `ASHP live list: ${ashp.active_count} active.`
      : `ASHP live list: not retrieved this run${ashp?.note ? ` — ${ashp.note}` : ""}.`;
  const teaser = change?.newly_observed.find((e) => e.status === "currently_in_shortage") ||
    change?.resolved[0];
  const teaserLine = teaser
    ? teaser.status === "currently_in_shortage"
      ? `Teaser flag — newly observed in this snapshot: ${teaser.generic_name} (first posted ${teaser.first_posted_date || "date not listed"}).`
      : `Teaser flag — resolved: ${teaser.generic_name}.`
    : "Teaser flag — none this week.";
  const changeLine = change
    ? `Change since ${change.previous_date}: ${change.headline_change}.`
    : "Change comparison unavailable — no prior snapshot to compare against.";
  const body =
    `Weekly shortage totals — snapshot ${snap.snapshot.snapshot_date} (${totals.event_count} events):\n` +
    `${fdaLine}\n${ashpLine}\n` +
    `${changeLine}\n${teaserLine}\n` +
    `Method: ${totals.method_line}\n` +
    (totals.notes ? `${totals.notes}\n` : "");
  const text = withAttestation(body, ev, snapshotFooter(snap.snapshot, snap.fellBackFrom));
  return {
    success: true,
    text,
    structured: {
      kind: "shortage_snapshot",
      success: true,
      ...common,
      totals,
      change: change
        ? {
            previous_date: change.previous_date,
            counts: change.counts,
            newly_observed: change.newly_observed.slice(0, MAX_RESULTS).map((e) => ({
              event_id: e.event_id,
              generic_name: e.generic_name,
              status: e.status,
              first_posted_date: e.first_posted_date,
            })),
            status_changes: change.status_changes,
            updated: change.updated,
            resolved: change.resolved.slice(0, MAX_RESULTS).map((e) => ({
              event_id: e.event_id,
              generic_name: e.generic_name,
              resolved_date: e.resolved_date,
            })),
            removed: change.removed.slice(0, MAX_RESULTS).map((e) => ({
              event_id: e.event_id,
              generic_name: e.generic_name,
              note: "no longer present in the current dataset",
            })),
            removed_count: change.removed.length,
            uncertain: change.uncertain,
            methodology: change.methodology,
            limitations: change.limitations,
          }
        : null,
      found: true,
    },
  };
}
