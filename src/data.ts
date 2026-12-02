/**
 * Pearls | ShortageSignal — snapshot data layer (Phase 2).
 *
 * Data: the GA-01 weekly snapshot files (weekly_snapshot.json +
 * shortage_events.json) in dated snapshot dirs. Read-only. The server
 * never writes to the snapshots, never invents an event, and never
 * reports a drug as "not in shortage" — a drug not in the snapshot is
 * reported as "not in this snapshot" only.
 *
 * Snapshot selection (plan §15): discover dated dirs, validate each,
 * use the latest VALID snapshot. If the newest dir is invalid, fall
 * back to the newest valid prior snapshot and disclose the fallback.
 * The `prior_snapshot_date` field inside weekly_snapshot.json is NOT
 * trusted for comparison — every file still lists 2026-11-02 and no
 * such dir exists. The previous snapshot is the previous dated dir.
 *
 * Grains (never conflate): the events file counts drug-grain events;
 * openFDA `total_records` counts presentations/records. The method
 * line says so on every snapshot answer.
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_SNAPSHOTS_DIR, DISCLAIMER, SOURCES_LINE, STATUS_VALUES } from "./pearls.js";

export function snapshotsDir(): string {
  return process.env.PEARLS_SNAPSHOTS_DIR || DEFAULT_SNAPSHOTS_DIR;
}

// --- Types (subset of the GA-01 files; events keep all fields) ---

export interface SnapshotSource {
  source_id: string;
  source_name: string;
  source_url?: string;
  total_records?: number;
  last_updated?: string;
  by_status?: Record<string, number>;
  event_count?: number;
  presentation_count?: number;
  count_method?: string;
  active_count?: number | null;
  previous_count?: number;
  note?: string;
}

export interface WeeklySnapshot {
  asset_id: string;
  snapshot_date: string;
  prior_snapshot_date: string;
  sources: SnapshotSource[];
  notes?: string;
  deltas_vs_prior?: Record<string, unknown>;
}

export interface ShortageEvent {
  event_id: string;
  generic_name: string;
  rxcui?: string;
  dosage_form?: string;
  therapeutic_category?: string[];
  status: string;
  presentation_statuses?: string[];
  presentation_count?: number;
  first_posted_date?: string;
  last_update_date?: string;
  resolved_date?: string | null;
  shortage_reason?: string;
  sole_source_stated?: boolean;
  confidence?: string;
  source_id?: string;
  source_url?: string;
}

export interface LoadedSnapshot {
  ok: true;
  /** Dated dir actually used (e.g. "2026-11-21"). */
  dirName: string;
  /** Newest dated dir, when it differs from dirName (fallback happened). */
  fellBackFrom: string | null;
  snapshot: WeeklySnapshot;
  events: ShortageEvent[];
  /** Non-fatal data-quality notes, e.g. duplicate event_ids deduped. */
  warnings: string[];
  /** UTC ISO timestamp when THIS server process loaded and validated
   *  the snapshot (Evidence Record `captured.verified_at`). This is
   *  the server-side load+validation time — NOT an ingest capture
   *  timestamp (the snapshot files carry none; see ATTESTATION.md). */
  verifiedAt: string;
}

export type LoadResult = LoadedSnapshot | { ok: false; dirName: string | null; error: string };

// --- Discovery + validation ---

function datedDirNames(root: string): string[] {
  try {
    return readdirSync(root, { withFileTypes: true })
      .filter((d) => d.isDirectory() && /^\d{4}-\d{2}-\d{2}$/.test(d.name))
      .map((d) => d.name)
      .sort();
  } catch {
    return [];
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Validate one dated dir. Returns the loaded snapshot or an error string. */
function loadDir(root: string, dirName: string): LoadedSnapshot | string {
  let weeklyRaw: unknown;
  let eventsRaw: unknown;
  try {
    weeklyRaw = JSON.parse(readFileSync(join(root, dirName, "weekly_snapshot.json"), "utf8"));
  } catch {
    return `weekly_snapshot.json in ${dirName} is missing or unparsable`;
  }
  try {
    eventsRaw = JSON.parse(readFileSync(join(root, dirName, "shortage_events.json"), "utf8"));
  } catch {
    return `shortage_events.json in ${dirName} is missing or unparsable`;
  }
  if (!isRecord(weeklyRaw) || typeof weeklyRaw.snapshot_date !== "string") {
    return `weekly_snapshot.json in ${dirName} has no snapshot_date`;
  }
  if (!Array.isArray(weeklyRaw.sources)) {
    return `weekly_snapshot.json in ${dirName} has no sources array`;
  }
  if (!Array.isArray(eventsRaw)) {
    return `shortage_events.json in ${dirName} is not an array`;
  }
  const warnings: string[] = [];
  const seen = new Set<string>();
  const events: ShortageEvent[] = [];
  for (const [i, e] of eventsRaw.entries()) {
    if (!isRecord(e) || typeof e.event_id !== "string" || !e.event_id) {
      return `shortage_events.json in ${dirName}: event at index ${i} has no event_id`;
    }
    if (typeof e.generic_name !== "string" || !e.generic_name) {
      return `shortage_events.json in ${dirName}: event ${e.event_id} has no generic_name`;
    }
    if (typeof e.status !== "string" || !(STATUS_VALUES as readonly string[]).includes(e.status)) {
      return `shortage_events.json in ${dirName}: event ${e.event_id} has unexpected status ${JSON.stringify(e.status)}`;
    }
    if (seen.has(e.event_id)) {
      warnings.push(`duplicate event_id ${e.event_id} in ${dirName} — kept first occurrence`);
      continue;
    }
    seen.add(e.event_id);
    events.push(e as unknown as ShortageEvent);
  }
  const snapshot = weeklyRaw as unknown as WeeklySnapshot;
  const fda = snapshot.sources.find((s) => s.source_id === "openfda_shortages");
  if (fda && typeof fda.event_count === "number" && fda.event_count !== events.length) {
    warnings.push(
      `event count mismatch in ${dirName}: openFDA source lists ${fda.event_count} events, events file has ${events.length} — using the events file`
    );
  }
  // Stamped at load+validation: the moment this server process
  // retrieved the snapshot files and verified them. Cached per dir,
  // so every answer from this process carries the same verified_at.
  return { ok: true, dirName, fellBackFrom: null, snapshot, events, warnings, verifiedAt: new Date().toISOString() };
}

const cache = new Map<string, LoadedSnapshot | string>();

function loadCached(root: string, dirName: string): LoadedSnapshot | string {
  const key = `${root}/${dirName}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const loaded = loadDir(root, dirName);
  cache.set(key, loaded);
  return loaded;
}

/**
 * Resolve the latest VALID snapshot, newest dated dir first. If the
 * newest dir is invalid, fall back to the newest valid prior dir and
 * report it via fellBackFrom. Returns an error only when NO valid
 * snapshot exists.
 */
export function ensureSnapshot(): LoadResult {
  const root = snapshotsDir();
  const dirs = datedDirNames(root);
  if (dirs.length === 0) {
    return { ok: false, dirName: null, error: "snapshot_unavailable" };
  }
  let firstError = "";
  for (let i = dirs.length - 1; i >= 0; i--) {
    const loaded = loadCached(root, dirs[i]);
    if (typeof loaded === "string") {
      if (!firstError) firstError = loaded;
      continue;
    }
    if (i !== dirs.length - 1) {
      return { ...loaded, fellBackFrom: dirs[dirs.length - 1] };
    }
    return loaded;
  }
  return { ok: false, dirName: dirs[dirs.length - 1], error: firstError || "snapshot_unreadable" };
}

/** The valid snapshot immediately before `currentDirName`, or null. */
export function ensurePreviousSnapshot(currentDirName: string): LoadedSnapshot | null {
  const root = snapshotsDir();
  const dirs = datedDirNames(root);
  const idx = dirs.indexOf(currentDirName);
  if (idx <= 0) return null;
  for (let i = idx - 1; i >= 0; i--) {
    const loaded = loadCached(root, dirs[i]);
    if (typeof loaded !== "string") return loaded;
  }
  return null;
}

// --- Staleness: a snapshot is stale once the latest Monday (ET) passes it ---

function todayET(): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { y: get("year"), m: get("month"), d: get("day") };
}

export function mostRecentMondayET(): string {
  const t = todayET();
  const date = new Date(Date.UTC(t.y, t.m - 1, t.d));
  const back = (date.getUTCDay() + 6) % 7; // days since Monday
  date.setUTCDate(date.getUTCDate() - back);
  return date.toISOString().slice(0, 10);
}

export function isStale(snapshotDate: string): boolean {
  return snapshotDate < mostRecentMondayET();
}

// --- Summary shaping ---

export function sourceList(snapshot: WeeklySnapshot): Array<{
  source_id: string;
  source_name: string;
  source_url?: string;
}> {
  return snapshot.sources.map((s) => ({
    source_id: s.source_id,
    source_name: s.source_name,
    ...(s.source_url ? { source_url: s.source_url } : {}),
  }));
}

export function totalsBlock(snapshot: WeeklySnapshot, events: ShortageEvent[]) {
  const fda = snapshot.sources.find((s) => s.source_id === "openfda_shortages");
  const ashp = snapshot.sources.find((s) => s.source_id === "ashp_live");
  return {
    event_count: events.length,
    fda: fda
      ? {
          total_records: fda.total_records,
          by_status: fda.by_status,
          event_count: fda.event_count,
          presentation_count: fda.presentation_count,
          count_method: fda.count_method,
        }
      : null,
    ashp: ashp
      ? {
          active_count: ashp.active_count ?? null,
          previous_count: ashp.previous_count,
          note: ashp.note,
          count_method: ashp.count_method,
        }
      : null,
    // Two grains, never conflated: the events file counts drug-grain
    // events; openFDA total_records counts presentations/records.
    method_line:
      "Events are drug-grain shortage events grouped by generic name; openFDA total_records counts presentations/records. ASHP was not retrieved this run when its count is absent — see its note.",
    notes: snapshot.notes || "",
  };
}

export function snapshotFooter(snapshot: WeeklySnapshot, fellBackFrom: string | null): string {
  const stale = isStale(snapshot.snapshot_date);
  const staleNote = stale
    ? ` This snapshot is from ${snapshot.snapshot_date} — the latest Monday snapshot hasn't landed yet.`
    : "";
  const fallbackNote = fellBackFrom
    ? ` The newest snapshot directory (${fellBackFrom}) could not be used, so this answer uses the ${snapshot.snapshot_date} snapshot.`
    : "";
  return `Snapshot ${snapshot.snapshot_date}.${fallbackNote}${staleNote} ${SOURCES_LINE} ${DISCLAIMER}`;
}
