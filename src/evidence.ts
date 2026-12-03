/**
 * Pearls | ShortageSignal — the Evidence Record (v1.1, ATTESTATION.md).
 *
 * Every tool result carries one, in `structuredContent.evidence` and
 * as an attestation line in the text answer. The record is built ONLY
 * from what the server actually retrieved, validated, and can
 * substantiate — never from the model's words, never broader than the
 * evidence supports.
 *
 * Fields (ATTESTATION.md §7):
 *   claim         — the substantive statement being made
 *   source        — the reporting authority (source_name)
 *   source_record — identifiable record reference (event_id + source URL)
 *   source_date   — source-reported / last-updated dates (NOT Pearls' dates)
 *   captured      — snapshot date + dir + verified_at (when THIS server
 *                   process loaded and validated the snapshot)
 *   verification  — what Pearls checked, and what it did NOT verify
 *   limitations   — missing records, staleness, conflicts, uncertainty
 *
 * The safeguard (ATTESTATION.md §5): Pearls attests to what it
 * retrieved, recorded, validated, and can substantiate — never to
 * the absolute truth of a changing real-world condition, never to
 * local availability, never to clinical suitability.
 *
 * A not-found answer carries an evidence record too: its claim is
 * the search performed, with the query, snapshot date, and sources
 * searched. A missing record is evidence of the search, never of
 * absence.
 */

import type { LoadedSnapshot, ShortageEvent, WeeklySnapshot } from "./data.js";
import { isStale } from "./data.js";
import { STATUS_LABELS } from "./pearls.js";

export interface EvidenceSourceRecord {
  event_id: string | null;
  source_id: string;
  source_url: string | null;
  source_urls: string[];
}

export interface EvidenceRecord {
  claim: string;
  source: string;
  source_record: EvidenceSourceRecord;
  source_date: {
    first_reported: string | null;
    last_updated: string | null;
  };
  captured: {
    snapshot_date: string;
    snapshot_dir: string;
    verified_at: string;
  };
  verification: {
    checked: string[];
    not_verified: string[];
  };
  limitations: string[];
}

/** What Pearls never claims to have verified, on any answer. */
export const NOT_VERIFIED = [
  "Whether the drug is in shortage in the real world beyond this snapshot",
  "Real-world or local availability at any pharmacy, hospital, or supplier",
  "Clinical suitability, substitutions, dosing, or treatment decisions",
  "Events reported after the snapshot date",
];

/** "November 22, 2026" from a UTC ISO timestamp. */
export function verifiedDate(verifiedAt: string): string {
  const d = new Date(verifiedAt);
  if (Number.isNaN(d.getTime())) return verifiedAt;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

function sourceUrls(snapshot: WeeklySnapshot): string[] {
  return snapshot.sources
    .map((s) => s.source_url)
    .filter((u): u is string => typeof u === "string" && u.length > 0);
}

function sourceNames(snapshot: WeeklySnapshot): string {
  return snapshot.sources.map((s) => s.source_name).join(" + ");
}

/** Latest source last_updated across the snapshot's sources, if any. */
function latestSourceUpdate(snapshot: WeeklySnapshot): string | null {
  const dates = snapshot.sources
    .map((s) => s.last_updated)
    .filter((d): d is string => typeof d === "string" && d.length > 0)
    .sort();
  return dates.length > 0 ? dates[dates.length - 1] : null;
}

/** Limitations shared by every answer from this snapshot. */
export function sharedLimitations(snap: LoadedSnapshot): string[] {
  const out: string[] = [];
  if (snap.fellBackFrom) {
    out.push(
      `The newest snapshot directory (${snap.fellBackFrom}) could not be used, so this answer uses the ${snap.snapshot.snapshot_date} snapshot.`
    );
  }
  if (isStale(snap.snapshot.snapshot_date)) {
    out.push(
      `This snapshot is from ${snap.snapshot.snapshot_date} — the latest Monday snapshot hasn't landed yet.`
    );
  }
  const ashp = snap.snapshot.sources.find((s) => s.source_id === "ashp_live");
  if (ashp && (ashp.active_count === null || ashp.active_count === undefined)) {
    out.push(
      "ASHP was not retrieved in this snapshot run — the snapshot may not include records only the ASHP list carries."
    );
  }
  return out;
}

function baseEvidence(
  snap: LoadedSnapshot,
  claim: string,
  source: string,
  sourceRecord: EvidenceSourceRecord,
  sourceDate: { first_reported: string | null; last_updated: string | null },
  checked: string[],
  extraLimitations: string[] = []
): EvidenceRecord {
  return {
    claim,
    source,
    source_record: sourceRecord,
    source_date: sourceDate,
    captured: {
      snapshot_date: snap.snapshot.snapshot_date,
      snapshot_dir: snap.dirName,
      verified_at: snap.verifiedAt,
    },
    verification: { checked, not_verified: [...NOT_VERIFIED] },
    limitations: [...sharedLimitations(snap), ...extraLimitations],
  };
}

function eventSource(event: ShortageEvent, snap: LoadedSnapshot): {
  name: string;
  record: EvidenceSourceRecord;
} {
  const src = snap.snapshot.sources.find((s) => s.source_id === event.source_id);
  return {
    name: src ? src.source_name : event.source_id || "unknown source",
    record: {
      event_id: event.event_id,
      source_id: event.source_id || "unknown",
      source_url: event.source_url || src?.source_url || null,
      source_urls: sourceUrls(snap.snapshot),
    },
  };
}

/** One drug's record: the claim is the source-reported status. */
export function evidenceForDrug(snap: LoadedSnapshot, event: ShortageEvent): EvidenceRecord {
  const { name, record } = eventSource(event, snap);
  const label = STATUS_LABELS[event.status as keyof typeof STATUS_LABELS] || event.status;
  return baseEvidence(
    snap,
    `${event.generic_name} is ${label}`,
    name,
    record,
    {
      first_reported: event.first_posted_date || null,
      last_updated: event.last_update_date || null,
    },
    [
      "Snapshot schema validated",
      "Record identifier present",
      "Status value within the documented set",
      "Source reference preserved",
    ]
  );
}

/** A search with matches: the claim is the match count. */
export function evidenceForSearch(
  snap: LoadedSnapshot,
  query: string,
  matches: ShortageEvent[],
  status?: string
): EvidenceRecord {
  const names = [...new Set(matches.map((e) => {
    const src = snap.snapshot.sources.find((s) => s.source_id === e.source_id);
    return src ? src.source_name : e.source_id || "unknown source";
  }))];
  const statusPart = status ? ` with status ${status}` : "";
  return baseEvidence(
    snap,
    `${matches.length} shortage record${matches.length === 1 ? "" : "s"} match${matches.length === 1 ? "es" : ""} "${query}"${statusPart} in the ${snap.snapshot.snapshot_date} snapshot`,
    names.join(" + ") || sourceNames(snap.snapshot),
    {
      event_id: null,
      source_id: matches[0]?.source_id || "GA-01 snapshot",
      source_url: null,
      source_urls: sourceUrls(snap.snapshot),
    },
    { first_reported: null, last_updated: latestSourceUpdate(snap.snapshot) },
    [
      "Snapshot schema validated",
      "Match count reconciled with the events file",
      "Source references preserved",
    ]
  );
}

/** Not-found: the claim is the SEARCH performed — never absence. */
export function evidenceForNotFound(
  snap: LoadedSnapshot,
  query: string,
  searched: number
): EvidenceRecord {
  return baseEvidence(
    snap,
    `No record matching "${query}" was found in the ${snap.snapshot.snapshot_date} snapshot`,
    sourceNames(snap.snapshot),
    {
      event_id: null,
      source_id: "GA-01 snapshot",
      source_url: null,
      source_urls: sourceUrls(snap.snapshot),
    },
    { first_reported: null, last_updated: latestSourceUpdate(snap.snapshot) },
    [
      "Snapshot schema validated",
      `Full events file searched for "${query}" (${searched} events)`,
      "Source references preserved",
    ],
    [
      "A missing record is evidence of the search only — it does not mean the drug is not in shortage.",
    ]
  );
}

/** Ambiguous: the claim is that N records match and none was picked. */
export function evidenceForAmbiguous(
  snap: LoadedSnapshot,
  query: string,
  candidates: ShortageEvent[]
): EvidenceRecord {
  return baseEvidence(
    snap,
    `"${query}" matches ${candidates.length} shortage records; no single record was selected`,
    sourceNames(snap.snapshot),
    {
      event_id: null,
      source_id: "GA-01 snapshot",
      source_url: null,
      source_urls: sourceUrls(snap.snapshot),
    },
    { first_reported: null, last_updated: latestSourceUpdate(snap.snapshot) },
    [
      "Snapshot schema validated",
      `${candidates.length} candidate records identified, each with its own identifier`,
      "Source references preserved",
    ],
    [
      "No record was selected on the user's behalf — the match is ambiguous until clarified.",
    ]
  );
}

/** The snapshot overview: the claim is the totals themselves. */
export function evidenceForSnapshot(
  snap: LoadedSnapshot,
  eventCount: number,
  extraLimitations: string[] = []
): EvidenceRecord {
  return baseEvidence(
    snap,
    `The ${snap.snapshot.snapshot_date} snapshot contains ${eventCount} shortage events`,
    sourceNames(snap.snapshot),
    {
      event_id: null,
      source_id: "GA-01 snapshot",
      source_url: null,
      source_urls: sourceUrls(snap.snapshot),
    },
    { first_reported: null, last_updated: latestSourceUpdate(snap.snapshot) },
    [
      "Snapshot schema validated",
      "Event count reconciled with the events file",
      "Status counts taken from the source's own by_status",
      "Source references preserved",
    ],
    extraLimitations
  );
}

/** An exposure assessment (Pearls Evolution): the claim is the counts
 *  of what the matching found in this snapshot — never a prediction
 *  about availability, never a purchasing recommendation. */
export function evidenceForExposure(
  snap: LoadedSnapshot,
  counts: {
    products_reviewed: number;
    potential_match: number;
    review_required: number;
    identifier_conflict: number;
    no_match_identified: number;
  },
  presentationCount: number,
  extraLimitations: string[] = []
): EvidenceRecord {
  return baseEvidence(
    snap,
    `${counts.products_reviewed} supplied product${counts.products_reviewed === 1 ? "" : "s"} assessed against the ${snap.snapshot.snapshot_date} snapshot: ` +
      `${counts.potential_match} potential match${counts.potential_match === 1 ? "" : "es"}, ` +
      `${counts.review_required} requiring review, ` +
      `${counts.identifier_conflict} identifier conflict${counts.identifier_conflict === 1 ? "" : "s"}, ` +
      `${counts.no_match_identified} with no match identified`,
    sourceNames(snap.snapshot),
    {
      event_id: null,
      source_id: "GA-01 snapshot",
      source_url: null,
      source_urls: sourceUrls(snap.snapshot),
    },
    { first_reported: null, last_updated: latestSourceUpdate(snap.snapshot) },
    [
      "Snapshot schema validated",
      `Presentation records validated (${presentationCount} records)`,
      "Matching applied per the five-level hierarchy (identifier, product+presentation, manufacturer+product, ingredient+strength+form, possible match)",
      "Source references preserved per finding",
    ],
    [
      "A potential match identifies documented overlap between the supplied product list and this snapshot's records. It does not establish that the organization will run out of a medication.",
      "No match identified means no corresponding record was found in this snapshot. It does not establish product availability or absence of supply risk.",
      ...extraLimitations,
    ]
  );
}

/**
 * The defensible attestation sentence. Form (ATTESTATION.md §5):
 * "On <date>, Pearls retrieved and validated a record from <source>
 * reporting <claim>." — never broader than the evidence. The date is
 * the day Pearls loaded and validated the snapshot (verified_at), NOT
 * the source's own dates, which ride in source_date. The claim follows
 * a colon so the sentence stays grammatical for every claim form.
 */
export function attestationStatement(ev: EvidenceRecord): string {
  const date = verifiedDate(ev.captured.verified_at);
  const refParts: string[] = [];
  if (ev.source_record.event_id) refParts.push(`Source record ${ev.source_record.event_id}`);
  if (ev.source_record.source_url) refParts.push(ev.source_record.source_url);
  const ref = refParts.length > 0 ? ` ${refParts.join(": ")}.` : "";
  const sourceDate = ev.source_date.last_updated
    ? ` Source last updated ${ev.source_date.last_updated}.`
    : "";
  const notFound = ev.claim.startsWith("No record matching")
    ? " This attests to the search performed, not to the absence of a shortage."
    : "";
  return (
    `Attested: On ${date}, Pearls retrieved and validated ${ev.source_record.event_id ? "a record" : "the data"} from ${ev.source} reporting: ${ev.claim}.${ref}${sourceDate}` +
    ` Pearls verified the record's schema, identifier, and status value; it did not verify real-world availability or local inventory.${notFound}`
  );
}
