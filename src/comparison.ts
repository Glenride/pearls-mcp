/**
 * Pearls | ShortageSignal — change intelligence (Phase 4, plan §8).
 *
 * Compares the two latest dated snapshot dirs DIRECTLY, matched by
 * stable event_id. Never trusts `prior_snapshot_date` or the
 * precomputed `deltas_vs_prior` — every weekly file still lists
 * prior_snapshot_date 2026-11-02 and no such dir exists, so those
 * deltas compare against Nov 2, not against the previous snapshot.
 *
 * Interpretation rules (plan §8, non-negotiable):
 * - Newly observed = in the current snapshot, not in the prior one.
 *   Never "newly reported shortage" — the source does not support it.
 * - Disappeared = "no longer present in the current dataset."
 *   Never "resolved" — resolved requires source data saying resolved.
 * - Resolved = present in the prior snapshot in a non-resolved status
 *   and status "resolved" in the current snapshot (or a resolved_date
 *   in the current record).
 * - Matching is by event_id. Two records are never assumed to be the
 *   same event just because their drug names match; a newly observed
 *   event that shares a drug name and dosage form with a prior record
 *   under a different identifier is flagged as uncertain.
 *
 * v1.2: describeUpdate reports the specific change, not just that a
 * record changed — which presentation-status values were added or
 * removed (set diff), presentation count before → after, shortage
 * reason change, sole-source change. presentation_statuses is a SET
 * of distinct status values, not per-presentation identities, so the
 * diff says which values appeared or disappeared, never which
 * presentations moved. NOTE: this deepening surfaces one record the
 * v1.1 diff missed (Promethazine Hydrochloride Injection, whose
 * stated shortage reason changed with no date/count/status change),
 * so the live Nov 21 vs Nov 17 updated count is 54, not 53.
 */

import { ensurePreviousSnapshot, ensureSnapshot, type LoadedSnapshot, type ShortageEvent } from "./data.js";

export interface StatusChange {
  event_id: string;
  generic_name: string;
  from_status: string;
  to_status: string;
}

export interface UpdatedEvent {
  event_id: string;
  generic_name: string;
  changes: string[];
}

export interface ChangeReport {
  current_date: string;
  previous_date: string | null;
  comparison_available: boolean;
  newly_observed: ShortageEvent[];
  status_changes: StatusChange[];
  updated: UpdatedEvent[];
  resolved: ShortageEvent[];
  removed: ShortageEvent[];
  uncertain: Array<{ generic_name: string; note: string }>;
  counts: {
    newly_observed: number;
    status_changes: number;
    updated: number;
    resolved: number;
    removed: number;
    uncertain: number;
  };
  headline_change: string;
  methodology: string;
  limitations: string[];
}

function fmtReason(v: string | undefined | null): string {
  return v == null || v === "" ? "not listed" : `"${v}"`;
}

function fmtBool(v: boolean | undefined | null): string {
  return v === true ? "yes" : v === false ? "no" : "not listed";
}

function describeUpdate(prev: ShortageEvent, curr: ShortageEvent): string[] {
  const changes: string[] = [];
  if (prev.last_update_date !== curr.last_update_date) {
    changes.push(`last update ${prev.last_update_date || "not listed"} → ${curr.last_update_date || "not listed"}`);
  }
  if ((prev.presentation_count ?? null) !== (curr.presentation_count ?? null)) {
    changes.push(`presentations ${prev.presentation_count ?? "?"} → ${curr.presentation_count ?? "?"}`);
  }
  // presentation_statuses is a SET of distinct status values, not
  // per-presentation identities: report which values appeared or
  // disappeared, never which presentations moved.
  const prevSet = new Set(prev.presentation_statuses || []);
  const currSet = new Set(curr.presentation_statuses || []);
  for (const s of [...currSet].filter((x) => !prevSet.has(x)).sort()) {
    changes.push(`presentation status added: ${s}`);
  }
  for (const s of [...prevSet].filter((x) => !currSet.has(x)).sort()) {
    changes.push(`presentation status removed: ${s}`);
  }
  if ((prev.shortage_reason ?? null) !== (curr.shortage_reason ?? null)) {
    changes.push(`shortage reason ${fmtReason(prev.shortage_reason)} → ${fmtReason(curr.shortage_reason)}`);
  }
  if ((prev.sole_source_stated ?? null) !== (curr.sole_source_stated ?? null)) {
    changes.push(`sole source stated ${fmtBool(prev.sole_source_stated)} → ${fmtBool(curr.sole_source_stated)}`);
  }
  return changes;
}

/** Diff two loaded snapshots. Pure function — no I/O. */
export function diffSnapshots(current: LoadedSnapshot, previous: LoadedSnapshot): ChangeReport {
  const prevById = new Map(previous.events.map((e) => [e.event_id, e]));
  const currById = new Map(current.events.map((e) => [e.event_id, e]));

  const newly_observed: ShortageEvent[] = [];
  const status_changes: StatusChange[] = [];
  const updated: UpdatedEvent[] = [];
  const resolved: ShortageEvent[] = [];
  const uncertain: Array<{ generic_name: string; note: string }> = [];

  // Prior records keyed by drug+form, for the identifier-change check.
  const prevByDrugForm = new Map<string, ShortageEvent>();
  for (const e of previous.events) {
    prevByDrugForm.set(`${e.generic_name.toLowerCase()}|${(e.dosage_form || "").toLowerCase()}`, e);
  }

  for (const curr of current.events) {
    const prev = prevById.get(curr.event_id);
    if (!prev) {
      newly_observed.push(curr);
      const sameDrug = prevByDrugForm.get(
        `${curr.generic_name.toLowerCase()}|${(curr.dosage_form || "").toLowerCase()}`
      );
      if (sameDrug && sameDrug.event_id !== curr.event_id) {
        uncertain.push({
          generic_name: curr.generic_name,
          note: `Newly observed as ${curr.event_id}, but a prior record for the same drug and dosage form exists under ${sameDrug.event_id} — it may be the same event re-identified, not a new shortage.`,
        });
      }
      continue;
    }
    if (prev.status !== curr.status) {
      if (curr.status === "resolved") {
        resolved.push(curr);
      } else {
        status_changes.push({
          event_id: curr.event_id,
          generic_name: curr.generic_name,
          from_status: prev.status,
          to_status: curr.status,
        });
      }
      continue;
    }
    const changes = describeUpdate(prev, curr);
    if (changes.length > 0) {
      updated.push({ event_id: curr.event_id, generic_name: curr.generic_name, changes });
    }
  }

  const removed: ShortageEvent[] = [];
  for (const prev of previous.events) {
    if (!currById.has(prev.event_id)) removed.push(prev);
  }

  const counts = {
    newly_observed: newly_observed.length,
    status_changes: status_changes.length,
    updated: updated.length,
    resolved: resolved.length,
    removed: removed.length,
    uncertain: uncertain.length,
  };
  const headline_change =
    `${counts.newly_observed} newly observed, ${counts.status_changes} status changes, ` +
    `${counts.updated} updated, ${counts.resolved} resolved, ${counts.removed} no longer present ` +
    `since ${previous.snapshot.snapshot_date}`;
  const limitations: string[] = [
    "Matching is by stable event identifier (event_id). A record is 'newly observed' when it appears in the current snapshot but not the prior one — that does not mean the shortage was newly reported.",
    "A record that disappears is described as 'no longer present in the current dataset', not as resolved. Resolved requires source data saying resolved.",
    "presentation_statuses lists distinct status values, not individual presentations — a status change says which values appeared or disappeared, not which presentations moved.",
    "A change may reflect a reporting adjustment rather than a real-world supply change.",
  ];
  if (uncertain.length > 0) {
    limitations.push(
      `${uncertain.length} newly observed event(s) share a drug name and dosage form with a prior record under a different identifier and cannot be confidently matched.`
    );
  }
  return {
    current_date: current.snapshot.snapshot_date,
    previous_date: previous.snapshot.snapshot_date,
    comparison_available: true,
    newly_observed,
    status_changes,
    updated,
    resolved,
    removed,
    uncertain,
    counts,
    headline_change,
    methodology: `Compared snapshot ${current.snapshot.snapshot_date} against ${previous.snapshot.snapshot_date} by stable event identifier (event_id).`,
    limitations,
  };
}

/** Load the current + previous snapshots and diff them. Null when no
 *  previous snapshot exists (comparison unavailable, not an error). */
export function compareLatest(): ChangeReport | null {
  const current = ensureSnapshot();
  if (!current.ok) return null;
  const previous = ensurePreviousSnapshot(current.dirName);
  if (!previous) return null;
  return diffSnapshots(current, previous);
}
