# Pearls ShortageSignal — method reference

## Sources

- **FDA openFDA Drug Shortages API** (`https://api.fda.gov/drug/shortages.json`) — the events in the snapshot are openFDA records. Source id `openfda_shortages`.
- **ASHP Drug Shortages List** — source id `ashp_live`. ASHP was not retrieved in the recent snapshots (direct HTTP is blocked by a Cloudflare challenge); its count is absent and must be reported as "not retrieved this run," never carried forward.

## Snapshot selection

Snapshots live in dated directories (`YYYY-MM-DD`). The server uses
the latest VALID directory and falls back to the newest valid prior
directory when the newest is invalid, disclosing the fallback. The
`prior_snapshot_date` field inside `weekly_snapshot.json` is not
trusted — every file still lists 2026-11-02. The previous snapshot is
the previous dated directory.

## Grains — never conflate

- The events file counts **drug-grain shortage events** (one record per generic drug), grouped by generic name.
- openFDA `total_records` counts **presentations/records** (1,581 in the 2026-11-21 snapshot vs. 225 events).
- ASHP's live bulletin count is a third, separate grain. Report each on its own terms.

## Comparison method

The change report diffs the two latest dated snapshot directories
directly, matched by stable event identifier (`event_id`,
`GA01-<slug>`). Categories:

- **Newly observed** — in the current snapshot, not in the prior one. Worded "newly observed in the current snapshot," never "newly reported shortage."
- **Status changes** — same event, different status (excluding transitions to resolved).
- **Updated** — same status, but last-update date, presentation count, or presentation statuses changed.
- **Resolved** — present in the prior snapshot in a non-resolved status, status "resolved" in the current snapshot (source data supports it).
- **Removed** — in the prior snapshot, not in the current one. Worded "no longer present in the current dataset," never "resolved."
- **Uncertain** — a newly observed event sharing a drug name and dosage form with a prior record under a different identifier; it may be the same event re-identified.

A change may reflect a reporting adjustment rather than a real-world
supply change. The comparison discloses its methodology and
limitations in every change answer. Accuracy is prioritized over
producing an impressive number of changes.

## Teaser flag

Exactly one: the first newly observed event currently in shortage,
else the first resolved event. It is a pointer to the Digest, not a
summary of the week.

## Evidence Record (v1.1)

Every tool result carries an Evidence Record (`evidence` in
`structuredContent`) and every text answer carries the attestation
line. Fields: claim, source, source record (event ID + source URL),
source dates (first reported / last updated), captured (snapshot
date + dir + `verified_at`, the UTC time this server process loaded
and validated the snapshot), verification (what was checked, what was
NOT verified), limitations. A not-found answer's evidence is the
search performed — never evidence of absence. The full standard is
`ATTESTATION.md`. The AI is the interface; the evidence is the
product.

## What the plugin never does

- Full lists or bulk export (the full digest / full analysis are separate Pearls products).
- Clinical recommendations, substitutions, dosing, or treatment advice.
- Local availability claims.
- Accounts, payments, tokens, or credits.
