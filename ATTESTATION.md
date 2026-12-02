# Pearls — Evidence-First Architecture & Attestation Standard

**Date:** Nov 22, 2026. **Owner decision:** attestation is the differentiator (his words, Nov 22). **Status:** PLAN.md Addendum 2 (controlling). This file is the working record: the standard, the gap analysis of v1.0.0, and the proposed v1.1 change set.

## 1. Positioning (supersedes PLAN.md §1–§2)

**PEARLS — Pharmaceutical Intelligence**
**SHORTAGESIGNAL — Source-Backed Drug Shortage Intelligence**

**Tagline:** Know what is reported. Know where it came from. Know when it was verified.

Pearls ShortageSignal provides traceable drug-shortage information grounded in documented public sources. It helps users investigate reported shortage status, examine relevant drug presentations, and understand changes in shortage records while preserving the provenance and timing of the underlying information.

Pearls differentiates itself through attestation, source transparency, evidence traceability, and disciplined data integrity — not simply by retrieving information or generating AI summaries.

**The AI is the interface. The evidence is the product.**

## 2. The three pillars

1. **Attestation** — a traceable relationship between the information presented and the source it was obtained from.
2. **Provenance** — origin, reporting authority, underlying record, and relevant dates, identifiable by the user.
3. **Data Integrity** — documented sources, controlled processing, transparent limitations, repeatable methods. No AI-generated assertions presented as source fact.

## 3. The Pearls Attestation Standard (7 points, governing every answer)

1. **Source identification** — name the organization/system the information came from. Never "according to available information."
2. **Evidence traceability** — preserve a reference to the underlying record whenever the source provides one (event ID, source URL). A user can trace an answer back to its evidence.
3. **Temporal attestation** — distinguish source-reported/updated date from Pearls' retrieval/capture/validation date. These are different dates and must never be conflated.
4. **Claim-to-evidence alignment** — every substantive claim is supported by the corresponding source information. Never make the source appear to say something more definitive than it says.
5. **Data integrity** — preserve the meaning of source fields through normalization. Names, statuses, presentations, dates, identifiers are not silently altered in ways that affect interpretation.
6. **Transparent limitations** — disclose missing records, stale data, conflicting sources, uncertain matching, dataset limits.
7. **Reproducibility** — preserve enough about the source record, dataset version, and processing method that a result can be reconstructed or independently checked.

## 4. Non-negotiable rule

**Pearls must never present an information claim without knowing its provenance and the evidence supporting it.**

## 5. The safeguard (what Pearls attests to)

Pearls attests to what it retrieved, recorded, validated, and can substantiate — **not** to the absolute truth of a changing real-world condition.

Attestable: "On November 22, 2026, Pearls retrieved and validated a record from the identified source reporting this drug as being in shortage."

Not attestable: "This drug is unavailable everywhere in the United States."

## 6. The Evidence Pipeline (supersedes "Data → AI → Answer")

**Source → Capture → Validation → Evidence → Interpretation → Attested Answer**

1. **Source** — FDA, ASHP, documented data authorities.
2. **Capture** — record, source reference, timestamps, snapshot.
3. **Validate** — schema, data integrity, provenance, consistency.
4. **Establish Evidence** — identify what the source actually supports.
5. **Interpret** — translate source-backed information into understandable language.
6. **Attest** — deliver a traceable, source-backed answer.

The AI operates downstream of the evidence. It never invents evidence upstream to support its answer. Models can change (or be removed from some processing steps) without compromising product integrity.

## 7. The Pearls Evidence Record

Every tool result carries one, in `structuredContent.evidence` and as an attestation line in the text answer:

| Field | Meaning | Source in v1 data |
|---|---|---|
| Claim | The substantive statement being made (e.g., reported shortage status) | tool output |
| Source | Reporting authority (e.g., FDA openFDA Drug Shortages API) | `source_name` |
| Source record | Identifiable record reference (event ID + source URL) | `event_id`, `source_url` |
| Source date | Original reported / last-updated date | `first_posted_date`, `last_update_date` |
| Captured | Dataset capture timestamp (when Pearls obtained it) | **missing in snapshots — see §8** |
| Verification | What Pearls checked: schema, integrity, provenance, and what it did NOT verify | server-side validation record |
| Limitations | Missing records, staleness, conflicts, uncertain matching | snapshot notes, stale flag |

A not-found answer carries an evidence record too — its claim is "searched this snapshot and did not find it," with the query, snapshot date, and sources searched. A missing record is evidence of the search, never of absence.

## 8. Gap analysis — v1.0.0 vs. the standard (verified Nov 22)

**Already true in v1.0.0 (keep):**
- Events carry `event_id`, `source_id`, `source_url`, `first_posted_date`, `last_update_date`; sources carry `source_name`, `source_url`, `last_updated`, `count_method`, `by_status`. The data supports the record — it is not yet *presented* as one.
- Every answer carries snapshot date + sources + disclaimer.
- Conservative comparison (disappearance ≠ resolved; newly observed ≠ newly reported).
- ASHP "not retrieved this run" is disclosed, not hidden — a limitation carried honestly.
- The code already performs capture → validate → interpret; it is not yet framed or surfaced as an evidence pipeline.

**Missing in v1.0.0 (v1.1 scope):**
1. **No Evidence Record object.** `source_url` sits buried in the event payload; text answers contain no verifiable source link and no attestation statement.
2. **No capture timestamp.** Snapshots carry `snapshot_date` and sources carry `last_updated`, but nothing records when Pearls retrieved/captured the data. v1.1 stamps `verified_at` at server load+validation (honest server-side claim); true ingest capture timestamps belong in future snapshot metadata (ingest change, out of plugin scope).
3. **No attestation statement in text answers.** Nothing states what Pearls retrieved, validated, and can substantiate — or what it did not verify.
4. **Old positioning language everywhere:** plugin.json (description, shortDescription, longDescription), README tagline, SKILL.md description, server instructions, SUBMISSION.md — all still "Know what's in shortage. Understand what's changing."
5. **Cards show no evidence section.** The widget footer has snapshot date + sources + disclaimer, but no source link, no source dates, no verification scope.
6. **No evidence tests.** Nothing asserts every tool result carries an evidence record, including not-found.

## 9. Proposed v1.1 change set — BUILT Nov 22, 2026 (113 checks, 0 failures; zip `pearls-plugin-v1.1.zip`)

- `src/evidence.ts` (new): builds the Evidence Record from event + snapshot metadata; attestation-statement builder.
- `src/data.ts` / `src/shortages.ts`: attach `evidence` to every tool's `structuredContent`; append the attestation line + source link to every text answer (including not-found and ambiguous).
- `src/server.ts`: server instructions gain the attestation statement + non-negotiable rule; `verified_at` stamped at snapshot load.
- Positioning strings: plugin.json, README, SKILL.md, `.app.json`, SUBMISSION.md → new tagline + "source-backed" language. (Note: `.app.json` carries no display strings — the display strings live in `plugin.json`'s interface.)
- Widget: Evidence section on Drug/Snapshot/Changes cards (source link, source dates, verification scope) — also added to the Search card, which carries the same evidence.
- Tests: evidence-record assertions on all 4 tools + not-found + ambiguous (`tests/test-evidence.ts`, 23 checks); full §22 suite re-run, 113 checks green.
- Out of scope for v1.1 (still): ingest capture timestamps, Witness attestation, on-chain anchoring.

## 10. Witness — related, not the same thing

The plugin's per-answer evidence record is Pearls' own retrieval + validation record. **It is not Witness attestation.** Witness is Glenride's separate attestation authority (signed attestations, claim + evidence + verifier + timestamp, public registry at dvaughnhouse.org/attestations; on-chain anchoring via the Pearls AttestationRegistry, built + proven on local Anvil only, nothing deployed). The GA-01 sell-readiness gate G3 ("Witness attestation on the whole series") still stands at **0 attested**. Do not claim Witness attests the plugin's answers, and do not present the Evidence Record as a Witness attestation.
