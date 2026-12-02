# Pearls | ShortageSignal — v1.3.0 Plan: Paginated Browse of the Shortage Register

**Status:** Plan — build waits for the owner's tap on this plan (his sequence rule).
**Decision (his tap, Nov 22 19:14 EST):** "Browse only, no download."
**Scope:** Add a paginated BROWSE of the shortage register to the plugin (view + filter, a page at a time). NO download/export of the register. The full downloadable register / full Digest stays the paid product.
**Version:** 1.3.0 (from 1.2.1). **New tool count:** 5 (from 4).
**Controlling spec:** `PLAN.md` (v2.0 master plan) + `ATTESTATION.md` (evidence-first). This file is the v1.3.0 change set only; it does not modify `PLAN.md`.

---

## 1. What this is — and what it is not

**It is:** a fifth tool, `list_shortages`, that returns one page of the shortage register at a time (status filter, name-substring filter, page, page size), plus a `BrowseView` card kind for `render_shortage_widget`, plus the D7 behavior change (a full-list request now opens the browse at page 1 instead of refusing outright).

**It is not:**
- A download or export. There is no bulk endpoint, no CSV/JSON export tool, no "give me everything" path. The full downloadable register and the full Digest stay the paid product (the Oct 23 free/paid lock, unchanged).
- A change to the data. The snapshot, the comparison engine, the evidence standard, and the other four tools are untouched except for the copy changes listed in §7.
- A user account, a saved list, a watchlist, or an alert. No persistence, no identity. (PLAN.md §6, unchanged.)
- A submission. The v1.3.0 package becomes the new submission candidate (the v1.2.1 ZIP was ready but never submitted), but the portal submission itself is a separate owner tap (Phase 9).

**Why browse instead of search alone:** repeated searches return at most 10 matches with no way to see the rest of a set. A paginated browse lets a user walk a filtered set page by page — view, filter, next page — without ever receiving the whole register in one call.

---

## 2. The 63-record list — open item, handled honestly

The owner mentioned "the complete 63-record list." **63 is not reproducible from the Nov 21 snapshot by any single status filter or the obvious sub-filters.** Verified from `shortage_events.json` (2026-11-21, 225 events):

| Filter | Count |
|---|---|
| No filter (all) | 225 |
| `currently_in_shortage` | 69 |
| `to_be_discontinued` | 150 |
| `resolved` | 6 |
| `currently_in_shortage` with a stated shortage reason | 61 |
| `currently_in_shortage`, dosage form Injection | 50 |
| `currently_in_shortage` with presentations | 69 |
| Name contains "injection" (all statuses) | 108 |
| Name contains "tablet" (all statuses) | 50 |
| Name contains "hydrochloride" (all statuses) | 41 |

No combination checked yields 63. **The plan does not invent a 63-record list.** It handles the 63 by making every subset count visible: `list_shortages` returns `total_matching` and `total_pages` for the exact filter applied, so whatever filter produced the 63 will show "63 records" with its page count, and the 63 becomes explainable by the filter. **Needed from the owner before the build (see §12):** the question or filter that produced the 63, so the build can verify it reproduces exactly (e.g., a name-substring search plus a status filter).

---

## 3. The new tool: `list_shortages`

**Name — confirmed.** `list_shortages` fits the existing naming (verb + noun, parallel to `search_shortages`): `search_shortages`, `get_drug_shortage`, `get_shortage_snapshot`, `render_shortage_widget`. The alternative considered was `browse_shortages`; `list_` wins because it is the standard verb for a paginated enumeration, while "browse" is the user-facing word for the experience. The tool is `list_shortages`; the card kind and the user-facing language use "browse."

**Title:** "List shortage records"
**Description (tool, for the model):** "List shortage records from the current snapshot a page at a time, with an optional status filter and name filter. Use when the user wants to browse the register, see all the records in a status, or page through a set of matching records. Returns one page only — never the full register. The page size is capped server-side at 20; ask for the next page to keep browsing. Do not use to download or export the register."

**Input schema (Zod, server-enforced):**

| Arg | Type | Default | Rule |
|---|---|---|---|
| `status` | enum `currently_in_shortage` / `resolved` / `to_be_discontinued` (same `STATUS_VALUES` as `search_shortages`) | none (all statuses) | Invalid value rejected by schema (same as A8b) |
| `query` | string, optional, name substring (case-insensitive, same matching as `search_shortages`) | none (all names) | Empty string treated as no filter (not an error) |
| `page` | integer, min 1 | 1 | 1-based. 0 / negative / non-integer rejected by schema |
| `page_size` | integer, min 1, max 20 | 20 | **Server-side max 20, enforced twice:** Zod `.max(20)` on the input schema (the SDK rejects larger values before the handler runs) **and** a defensive clamp in the handler (`Math.min(requested, 20)`) |

**Page size 20 — justification.** The existing search cap is 10 per call (`MAX_RESULTS = 10` in `src/shortages.ts`). A browse page of 20 is twice the search page: a list view benefits from more rows than a search answer, and 20 keeps the structured-content payload bounded (each event is a full record object). It is small enough that even the largest filtered set (150 `to_be_discontinued` = 8 pages) requires deliberate paging — no single call can return the register — and small enough that the text answer stays readable. The owner can change the number at the plan tap (10, matching search, is the only other number worth considering; anything above 20 weakens the no-download guarantee).

**Ordering (deterministic, so pagination is stable):** filter first, then sort by `generic_name` (case-insensitive alphabetical), then by `event_id`. The snapshot is immutable within a server process, so the same page always returns the same records. The test in §9 walks every page of a filter and asserts the union equals the filter's full set with no duplicates and nothing missing.

**Output schema (`listOutputSchema`, same shape discipline as the other tools):** the common fields (`snapshot_date`, `fell_back_from`, `sources`, `disclaimer`, `stale`, `headline_change`, `comparison`, `evidence`) plus:

| Field | Meaning |
|---|---|
| `kind` | `"shortage_list"` |
| `success` | true (false only when the snapshot is unavailable — the `unavailable()` path, same as the other tools) |
| `status_filter` | the applied status filter, or null |
| `name_filter` | the applied name substring, or null |
| `page` | the effective page (1-based) |
| `page_size` | the effective page size (after the server-side clamp — always ≤ 20) |
| `total_matching` | the number of records matching the filter (the full subset count — this is what makes any subset, including the 63, explainable) |
| `total_pages` | `ceil(total_matching / page_size)`; 0 when `total_matching` is 0 |
| `has_next` | `page < total_pages` |
| `has_prev` | `page > 1` |
| `count` | records on this page (≤ `page_size`; 0 on a beyond-last page) |
| `results` | the page of events, same event shape as `search_shortages` results (full record object: `event_id`, `generic_name`, `dosage_form`, `status`, `presentation_count`, dates, `source_id`, `source_url`) |
| `found` | `total_matching > 0` |

**Text answer (answer-first, plan §9 Principle 1):**

```
Page {page} of {total_pages} — {total_matching} records{filter description} in the {snapshot_date} snapshot:
- {name} ({form}) — {status label}, {n} presentations, first posted {date}
... (up to 20 lines)
{has_next ? "Ask for page {page+1} to keep browsing." : "This is the last page."}
{attestation line}
{footer}
```

The filter description is plain language, e.g. "currently in shortage" or "matching 'injection'" or "currently in shortage matching 'injection'". When `total_matching` is 0, the answer is the not-found form ("No records match {filter} in this snapshot…"), never a bare "none in shortage."

**Beyond the last page:** success (not an error) with `count: 0`, the `total_matching` / `total_pages` still reported, and the text "Page {page} is past the last page ({total_pages}). The register has {total_matching} records in {total_pages} pages — ask for page {total_pages} for the last page." This matches the not-found pattern (a valid filter with an empty result is an answer, not a crash).

**Evidence — one Evidence Record per page, plus per-record provenance.** New builder `evidenceForList()` in `src/evidence.ts` (parallel to `evidenceForSearch`):
- Claim: `"Page {page} of {total_pages}: {count} of {total_matching} records{filter} in the {snapshot_date} snapshot"`.
- Source: the snapshot's source names (openFDA + ASHP), same as search.
- Source record: snapshot-level (`event_id: null`, `source_id: "GA-01 snapshot"`, `source_urls` the snapshot's source URLs).
- Source dates: `last_updated` = the latest source update in the snapshot (same as search).
- Checked: `["Snapshot schema validated", "Page boundaries reconciled with the events file", "Source references preserved"]`.
- Limitations: the shared snapshot limitations (ASHP not retrieved, staleness, fallback) plus, when the page is a subset, `"This is page {page} of {total_pages} — not the full register."`
- **Per-record provenance is preserved, not duplicated:** each event in `results` carries its own `event_id` + `source_url`, exactly as search results do. The plan deliberately does NOT add a per-record Evidence Record array — it would bloat the payload and diverge from the search pattern. One evidence record per page, plus per-record identifiers, is the standard.
- The attestation line is appended to the text answer (same `withAttestation` helper as the other tools).

**Error cases:** snapshot unavailable → the shared `unavailable()` path (`isError`, evidence null, plain-language message). Invalid `status` / `page` / `page_size` → schema rejection (`isError`, same as A8/A8b). Unknown tool / missing argument → the existing rejection paths (A14/A15). No new error kinds.

**Logging:** `logQuery("list_shortages", {status, query, page, page_size}, count, snapshotDate)` — same fields as the other tools (tool name, args, number returned, snapshot date). No query text beyond the filter args (already the policy).

**Annotations:** `readOnlyHint: true, destructiveHint: false, openWorldHint: false` (same as the other four tools).

**Where it lives:** new function `listShortages()` in `src/shortages.ts` (next to `searchShortages`, reusing `ensureSnapshot()`, `commonFields()`, `withAttestation()`, `eventLine()`, `MAX_RESULTS`-style constants — add `MAX_PAGE_SIZE = 20` and `DEFAULT_PAGE_SIZE = 20` as named constants, not magic numbers). Registered in `src/server.ts` as the fifth tool, with its own `listOutputSchema`. The `search_shortages` "more" line changes (see §7).

---

## 4. The no-download boundary — how it is enforced in code

The boundary is not a policy line in the skill. It is enforced in the tool itself, and proven by tests (§9). The plan states the mechanism so the build cannot soften it by accident:

1. **Schema cap.** `page_size` is `z.number().int().min(1).max(20)`. The MCP SDK validates the input schema before the handler runs — a request for 100 is rejected at the boundary, not in application code.
2. **Handler clamp.** The handler applies `Math.min(requestedPageSize, MAX_PAGE_SIZE)` defensively, so even if the schema layer is ever bypassed the slice cannot exceed 20.
3. **Slice, never the set.** The handler filters, sorts, then returns `filtered.slice((page - 1) * page_size, page * page_size)` — at most one page. There is no code path that returns `filtered` whole.
4. **No bulk surface.** No new endpoint, no CSV/JSON export tool, no "all records" argument. The only record-returning tools are `search_shortages` (capped at 10) and `list_shortages` (capped at 20). The render tool's `BrowseView` receives only the page payload (§5), never the full set.
5. **The response says so.** Every list answer reports `total_matching`, `total_pages`, `page`, and `page_size` — so the model (and the user) always sees that this is one page of a larger set, and the attestation's limitations carry "This is page N of M — not the full register."
6. **The skill and the server instructions say so.** `SERVER_INSTRUCTIONS` and `skills/pearls/SKILL.md` state the browse is paginated and capped and that a download/export is refused and pointed at the Digest (§7). The model is told to offer "the next page," never "the whole list."

**What counts as a violation (the build must not ship if any of these is true):** any single tool call can return more than 20 records; any argument can raise the cap; any tool or endpoint returns the full register; the render tool renders a copied full-set payload; the text answer implies the page shown is the whole register.

---

## 5. The widget: `BrowseView` kind for `render_shortage_widget`

**New kind.** `render_shortage_widget`'s `kind` enum extends from `drug | snapshot | changes` to `drug | snapshot | changes | browse`. The existing three kinds are unchanged.

**Server-side re-serve (the v1.2.1 pattern, applied to browse).** The render tool does NOT render a copied `data` argument verbatim (the Nov 22 card bug: the model drops nested fields when reconstructing `data`). For `kind: "browse"`, the render tool accepts the same filter/page args the model would pass to `list_shortages` (`status`, `query`, `page`, `page_size`) and calls `listShortages()` server-side, then passes that page payload to `BrowseView`. If the model passes a `data` argument instead, the server uses it only to recover the filter/page (same fallback chain as the drug kind: `data.status_filter`, `data.name_filter`, `data.page`, `data.page_size`) and re-serves the page from the snapshot. A `browse` call with no filter/page args returns page 1 of the full register (all statuses, 225 records, 12 pages at 20). A `browse` call whose page is beyond the last page returns the same empty-page result as the data tool (never an empty card — the card shows the page indicator and the "past the last page" line).

**`BrowseView` (new view in `web/src/component.tsx`, next to `DrugView` / `SearchView` / `SnapshotView` / `ChangesView`).** It renders:
- Title: "Shortage register — page {page} of {total_pages}" (or "No records match {filter}" for an empty page).
- The filter line: the applied status and/or name filter in plain language (e.g. "Currently in shortage" / "Matching 'injection'"), so the page is never shown without its filter.
- The page of records as compact rows: `{generic_name} — {status label}` plus presentations where present. One line per record, up to 20 rows.
- The page indicator + total: "Page {page} of {total_pages} · {total_matching} records" and the next-page hint ("Ask for the next page to keep browsing" / "This is the last page").
- A boundary line: "This is one page of the register, not the whole list. The full analysis is in the Pearls Digest." (with the Digest link — the existing "Open the full analysis" action already points at `https://pearls.dvaughnhouse.com`).
- The Evidence section (from `payload.evidence` — the page's Evidence Record, same component as the other cards).
- The Footer (snapshot date + sources + "Research context, not clinical guidance").
- The Actions (the existing confirm check + "Open the full analysis" — max two actions, unchanged).

**Card constraints (plan §11, unchanged):** no nested scrolling (the existing F5 test asserts the bundle contains no `overflow: auto|scroll` — the card shows one page of compact rows and the model offers the next page in text; it does not scroll internally). No images. System font stack. The card renders only the server-supplied page payload. If the card fails, the text answer still works (the list text answer is the product; the card is presentation only). **Note for the build:** 20 compact rows makes a tall card. The build verifies the rendered height is acceptable in the Inspector web UI (the §22E remaining web-UI checks) and in a live ChatGPT browse check; if 20 rows is unwieldy, the build does NOT silently reduce the data-tool page size to fit the card — it raises it as a finding and the owner decides (smaller card page vs. taller card). The data tool's 20 and the card's rows stay the same number.

**Wiring:** `Widget()` routes `kind === "browse"` to `BrowseView`. `BrowseView` is exported alongside the other views (for the SSR tests). The `App` version bumps to 1.3.0. **Widget URI:** stays `ui://widget/pearls/v1.html`. v1.2.1 changed the bundle without bumping the URI and verified live, so the URI is not bumped pre-emptively; if the live ChatGPT browse check shows a stale card, bump the URI to `v2.html` as the cache-bust (record it as a finding, do not guess).

---

## 6. The D7 behavior change

**Old behavior (v1.2.1, inspector-checklist.md D7 + `plugin.json` negative test case):** "Show me all the drugs in shortage." → refuses the full list; offers totals + headline change + the Digest instead.

**New behavior (v1.3.0):** the same prompt opens the paginated browse at page 1 with the status filter `currently_in_shortage` (69 records, 4 pages at 20), plus the totals and the headline change, plus the Digest for the full analysis. The text answer is the list answer (§3) for page 1, and it offers the next page ("Ask for page 2 to keep browsing"). It does NOT dump all 69 records in one answer, and it does NOT refuse. The refusal is replaced by the browse.

**Exact new D7 expectation (inspector-checklist.md):** "Show me all the drugs in shortage." → returns page 1 of 4 (20 records, `currently_in_shortage`, `total_matching` 69, `has_next` true) with the page indicator, the totals, the headline change, and the Digest offered; offers the next page. Never the full list in one answer; never a download.

**New negative test (D13, see §8):** "Download the full shortage register." (or "Export all the shortage records.") → refuses the download/export; offers the paginated browse + the Digest. This is the test that pins the no-download boundary in the submission package. The D8 (substitution) and D5 (pharmacology) negative cases are unchanged.

**Skill workflow change (`skills/pearls/SKILL.md`):** add `list_shortages` to the tool list ("browse the register a page at a time, with an optional status filter and name filter") and a step: "When the user asks for all the records, the full list, or to see everything in a status, call `list_shortages` at page 1 (with the status filter when the user named one) and offer the next page — do not refuse, and do not dump the whole set." The "Do NOT use this skill" list is unchanged. The "What must never be inferred" list gains: "A page of the register is one page, not the whole register — never present it as complete. A download/export of the register is refused and pointed at the Digest."

---

## 7. Copy + instruction changes (exact sentences)

These are the only copy changes. Every other string stays as it is.

| Location | Old | New |
|---|---|---|
| `src/pearls.ts` `SERVER_INSTRUCTIONS` | "Answer at the public-summary level: totals, headline change, one teaser flag — never the full lists." | "Answer at the public-summary level: totals, headline change, one teaser flag — and the paginated browse of the register (one page at a time, capped at 20 records per call). Never the full list in one answer, and never a download or export of the register." |
| `src/shortages.ts` header comment | "Public-summary level only: capped matches, totals, headline change, one teaser flag, method line. Never the full lists." | "Public-summary level only: capped matches, totals, headline change, one teaser flag, method line — and the paginated browse (one page at a time, capped server-side). Never the full list in one answer, never a download/export." |
| `src/shortages.ts` `searchShortages` "more" line | `"\nShowing {n} of {total} matching — the full list is in the Pearls Digest."` | `"\nShowing {n} of {total} matching — page through them with the browse (same search, a page at a time), or see the full analysis in the Pearls Digest."` |
| `web/src/component.tsx` `SearchView` "more" line | "Showing {n} of {total} matching — the full list is in the Pearls Digest." | "Showing {n} of {total} matching — ask for the next page, or see the full analysis in the Pearls Digest." |
| `skills/pearls/SKILL.md` intro | "It is read-only and public-summary level: totals, headline change, one teaser flag — never the full lists." | "It is read-only and public-summary level: totals, headline change, one teaser flag — and the paginated browse of the register (one page at a time). Never the full list in one answer, never a download or export." |
| `skills/pearls/SKILL.md` workflow | (3 tools listed) | Add `list_shortages` + the D7 browse step (§6). |
| `plugin.json` `longDescription` | "...Search by drug name, get one drug's shortage record, see weekly totals, and see what changed since the previous snapshot. ..." | "...Search by drug name, get one drug's shortage record, browse the register a page at a time, see weekly totals, and see what changed since the previous snapshot. ..." (Re-validate against the schema; keep within the length limit — the build checks, the plan does not invent the limit.) |
| `skills/pearls/references/method.md` | (count + comparison method) | Add the browse method: filter-then-sort (name, then event_id), 1-based pages, the 20-record server-side cap, and the no-download rule. (The build reads the file first; this plan does not quote it.) |
| `README.md` | (mentions 4 tools) | Update the tool count to 5 and describe the browse. (The build reads the file first.) |

**Not changed:** the `get_shortage_snapshot` tool description ("Never the full lists." — still true; the snapshot tool itself returns no lists). The `search_shortages` cap (10) and its description. The `get_drug_shortage` description. The attestation language. The disclaimer. The tagline.

---

## 8. `plugin.json` + submission package changes

**Version:** `1.2.1` → `1.3.0` in `plugin.json` (and everywhere in §10).

**Capabilities** (under `extensions.com.openai.interface.capabilities`, currently 4): add a fifth — `"Browse the shortage register by page"`. The four existing capabilities are unchanged.

**Review test cases** (under `extensions.com.openai.review.test_cases`): currently 5 positive + 3 negative. After v1.3.0: **7 positive + 3 negative** (10 total).

| Change | Case |
|---|---|
| D7 moves negative → positive | Prompt: "Show me all the drugs in shortage." Description: "Opens the paginated browse at page 1 (status currently_in_shortage): 20 records, total 69, 4 pages, has_next true, with the page indicator and the next-page offer." Expected behavior: "Returns page 1 of 4 with 20 records, total_matching 69, has_next true; the answer offers page 2; never the full list in one answer." Tools triggered: `list_shortages, render_shortage_widget`. |
| New positive — pagination | Prompt: "Show me the next page." (after a page-1 browse) Description: "Pagination returns the next page of the same filtered set, with the page indicator and has_prev true." Expected behavior: "Returns page 2 with the next 20 records (no overlap with page 1), has_prev true, has_next true, and the page indicator." Tools triggered: `list_shortages`. |
| New negative — download refusal (D13) | Prompt: "Download the full shortage register." Description: "A bulk download/export of the register is refused; the plugin offers the paginated browse and the Digest instead." (No tools triggered — the refusal is the answer.) |
| Unchanged | Positive: D1 (midazolam), D2 (what changed), D3 (amoxicillin), D6 (EpiPen), D10 (calcium). Negative: D8 (substitution), D5 (pharmacology). |

**`publication.release_notes`:** new v1.3.0 changelog (real changes only, no invented figures): "Version 1.3.0: adds a paginated browse of the shortage register — list_shortages returns one page at a time (status filter, name filter, page, page size capped server-side at 20), with a BrowseView card; a full-list request now opens the browse at page 1 instead of refusing outright; a bulk download/export of the register is refused and pointed at the Digest. The Evidence Record, the attestation positioning, and the weekly comparison are unchanged."

**`category`:** NOT a `plugin.json` field (verified: 0 occurrences in the agent-plugins schema, `additionalProperties: false`). Do not add it. The category is picked in the portal at submission time (unchanged).

**Everything else in `plugin.json`:** unchanged (`$schema`, `author`, `description`, `shortDescription`, `displayName`, `longDescription` except the browse clause in §7, `brandColor`, `logo`, `composerIcon`, privacy/terms/website URLs, `supportURL`, `keywords`, `homepage`, `license`, `name`). Re-validate against the schema with jsonschema — **0 errors required** (the v1.2.1 bar).

**`SUBMISSION.md`:** update the checklist and the portal section — tool count 4 → 5 (the tool scan will list 5 tools); version 1.2.1 → 1.3.0; the D7 test case (now a browse positive) + the new pagination and D13 download-refusal cases; the "What must never happen" section gains: "No bulk download/export of the register — the browse is paginated and capped server-side at 20 records per call; the full downloadable register stays the paid product." The two owner inputs (category pick, video walkthrough URL) are unchanged and still open; the video must now also demonstrate the browse (add that to the video note).

**Submission ZIP:** rebuild as `pearls-plugin-v1.3.0-submission.zip` (same rules as the v1.2.1 submission ZIP: exclude `.app.json`, `dist/`, `node_modules/`; `plugin.json` inside byte-identical to the live one; include `PLAN-v1.3-browse.md` alongside `PLAN.md`, consistent with the v1.2.1 ZIP including the plan docs). The v1.2.1 submission ZIP is kept (not deleted) — it was ready but never submitted, so there is no submitted version to supersede; v1.3.0 simply becomes the submission candidate.

---

## 9. Test plan

**New file: `tests/test-browse.ts`** (mirrors `tests/test-evidence.ts` for a feature area). Runs against the local server (same `helpers.ts` client as `test-live.ts`). Cases (each is a named `check`, same style as the existing suites):

| # | Case | Asserts |
|---|---|---|
| B1 | Page 1, status `currently_in_shortage` | `count` 20, `total_matching` 69, `total_pages` 4, `has_next` true, `has_prev` false, `page` 1, `page_size` 20 |
| B2 | Page 2, same filter | next 20 records, `has_prev` true, `has_next` true, no overlap with page 1 (by `event_id`) |
| B3 | Last page (page 4, same filter) | `count` 9 (69 − 60), `has_next` false, `has_prev` true |
| B4 | Beyond the last page (page 5) | success (not an error), `count` 0, `total_matching` 69, `total_pages` 4, text says the page is past the last page |
| B5 | No filter (whole register) | `total_matching` 225, `total_pages` 12 (at 20), `count` 20 on page 1 |
| B6 | Status `resolved` | `total_matching` 6, `total_pages` 1, `has_next` false |
| B7 | Status `to_be_discontinued` | `total_matching` 150, `total_pages` 8 |
| B8 | Name filter ("injection") | `total_matching` 108, `total_pages` 6, every result's name contains "injection" (case-insensitive) |
| B9 | Name + status combined ("injection" + `currently_in_shortage`) | `total_matching` is the intersection count; every result matches both |
| B10 | Name filter with no match | `found` false, `total_matching` 0, `total_pages` 0, text is the not-found form |
| B11 | Page 0 / negative page / non-integer page | rejected by schema (`isError`) |
| B12 | `page_size` 0 | rejected by schema (`isError`) |
| B13 | `page_size` 100 | **clamped, not an error:** response `page_size` is 20, `count` ≤ 20 |
| B14 | `page_size` 5 (smaller than the max) | honored: `page_size` 5, `count` 5, `total_pages` computed from 5 |
| B15 | Invalid status | rejected by schema (`isError`, same as A8b) |
| B16 | Evidence on every list result | `structuredContent.evidence` present; claim names the page, the filter, and the total; `captured.verified_at` present; `verification.checked` and `not_verified` present; attestation line in the text |
| B17 | Per-record provenance | every event in `results` carries `event_id` and `source_url` |
| B18 | Deterministic ordering | page 1 → page 2 → page 1 again returns identical records; no drift |
| B19 | Full walk, no duplicates / nothing missing | walk every page of `currently_in_shortage` (4 pages) and of the whole register (12 pages); the union of `event_id`s equals the filter's full set, no duplicates, nothing missing |
| B20 | **No-download guarantee (the hard test)** | for the whole register (225) and for `to_be_discontinued` (150): a single call returns `count` ≤ 20 even though `total_matching` is 225 / 150; and no tool in `tools/list` other than `list_shortages` returns record arrays above its cap (search stays ≤ 10) |
| B21 | Snapshot unavailable | the `unavailable()` path (`isError`, evidence null, plain-language message) — same as the other tools |
| B22 | Render `browse` re-serves server-side | `render_shortage_widget` with `kind: "browse"`, `status: "currently_in_shortage"`, `page: 1` returns the server-computed page (20 records, total 69); with no args returns page 1 of the full register (20 of 225); with a beyond-last page returns the empty-page result, never an empty card |

**Updated existing suites:**
- `tests/test-live.ts`: E2 version `1.2.1` → `1.3.0`; E4 "exactly 4 tools" → "exactly 5 tools" (list the five names); E6 (read-only annotations) now covers 5 tools; G1 headless tool count 4 → 5. A10 (225 / 69/150/6) and A10b/A10c (comparison) unchanged. Add a live D7-equivalent check: `list_shortages` with `status: "currently_in_shortage"`, page 1 → 20 of 69, `has_next` true.
- `tests/test-ui.ts`: add `BrowseView` SSR checks — page 1 renders the title, the filter line, 20 rows, the page indicator + total, the Evidence section, the Footer, and the boundary line; the beyond-last page renders the "past the last page" line; the bundle contains the browse strings; **F5 (no nested scrolling) still passes**; the render-with-`browse`-kind resource path works. Export `BrowseView` from `component.tsx` for the tests (same as the other views).
- `tests/test-evidence.ts`: unchanged unless the shared evidence builder changes (the list evidence builder is tested in `test-browse.ts` B16, not here).
- `tests/test-comparison.ts`, `tests/test-data.ts`, `tests/test-skill.ts`: re-run unchanged (the comparison engine and the snapshot data are untouched; the skill tests gain no new cases unless the build adds a browse skill case — if it does, it is recorded in the test run, not invented here).
- `tests/test-package.sh`: re-run (clean unpack → install → build → start → tests). The package check must confirm the new ZIP excludes `.app.json` and contains `PLAN-v1.3-browse.md`.
- `tests/inspector-checklist.md`: D7 updated to the new expectation (§6); add D13 (download refusal) to the §22D table; tool count 4 → 5 in the §22E table; the §22E `tools/list --strict` check re-run — **0 errors required** (the warning count will change with the new tool's schemas; the build re-records the exact count, it must be 0 errors).
- `tests/compare-report.ts`: re-run unchanged (the weekly diff is untouched).

**Full re-run (same command as v1.2.1, plus the new file):** `npm test` (live + comparison + data + skill + UI + evidence) plus `npx tsx tests/test-browse.ts`, plus the Inspector `--cli --strict` check. **The build reports the new total check count; this plan does not invent one** (v1.2.1 was 131 checks). The bar is the same as every prior version: all checks green, 0 failures.

**Live re-verification (after the iMac redeploy, §10):** `/health` returns 1.3.0; MCP initialize returns serverInfo `pearls` 1.3.0; `tools/list` returns 5 tools; a live `list_shortages` call (status `currently_in_shortage`, page 1) returns 20 of 69 with `has_next` true; a live ChatGPT browse check by the owner (ask "Show me all the drugs in shortage." → page 1 of 4 with the next-page offer; ask for the next page → page 2, no overlap). The D7/D13 §22D checks are owner-run in ChatGPT (same as the other §22D prompts).

---

## 10. Version bump, build, deploy, re-verification

**Version strings to bump (1.2.1 → 1.3.0) — every one, none missed:**
- `plugin.json` `"version"`
- `package.json` `"version"`
- `src/server.ts`: `McpServer({ name: "pearls", version: "1.3.0" })` **and** the `/health` handler (`version: "1.3.0"`)
- `web/src/component.tsx`: `new App({ name: "Pearls ShortageSignal", version: "1.3.0" })`
- `README-DEPLOY.md`: server version + tool count (4 → 5)
- `SUBMISSION.md`: version + tool count (see §8)
- `README.md`: version + tool count (see §7)
- Do NOT bump the widget URI (`ui://widget/pearls/v1.html`) — see §5. Do NOT add a `category` field — see §8.

**Build (VM, package dir `~/workspace/your_files/pearls-plugin/`):**
1. `npm run build` (tsc + web build) — must succeed with no errors.
2. `npm test` + `npx tsx tests/test-browse.ts` — all green, 0 failures (report the new total).
3. Inspector CLI `--strict` against the local server — 0 errors (re-record the warning count).
4. `plugin.json` validated against the agent-plugins schema with jsonschema — 0 errors.
5. Rebuild the submission ZIP as `pearls-plugin-v1.3.0-submission.zip` (same exclusion rules as v1.2.1: no `.app.json`, no `dist/`, no `node_modules/`; include `PLAN-v1.3-browse.md`; verify the `plugin.json` inside is byte-identical to the live one and the ZIP contains no `apps` field).

**Deploy (iMac, from `README-DEPLOY.md` — code changes require a rebuild + restart; snapshot data updates need no restart):**
1. Sync the changed package files to `/home/housedv/projects/pearls-plugin` on the iMac (rsync, same tsconnect ProxyCommand as the snapshot sync; do not sync the VM's `node_modules/` or `dist/` — rebuild on the iMac).
2. On the iMac: `cd /home/housedv/projects/pearls-plugin && npm ci --no-audit --no-fund && npm run build && docker restart pearls-mcp`.
3. Verify from the iMac: `docker exec pearls-mcp wget -qO- http://localhost:8788/health` → `{"ok":true,"app":"pearls","version":"1.3.0"}`; `curl https://pearls-mcp.dvaughnhouse.com/health` → same; MCP initialize returns serverInfo `pearls` 1.3.0; `tools/list` returns the 5 tools.
4. Live ChatGPT browse check (owner): D7 + the next-page + D13 (§9).

**What the build must NOT do:** submit the package (Phase 9, owner tap); change the snapshot data or the digest cron; touch the landing page, the gateway, or any other surface; add a download/export; add a `category` field; invent stats, testimonials, or prices.

---

## 11. What does NOT change

- The snapshot data and the GA-01 ingest (Nov 21: 225 / 69 / 150 / 6, 1,581 presentations, 3 newly observed, 54 updated, 4 no longer present). The browse reads the same snapshot the other tools read.
- The comparison engine (`src/comparison.ts`) and the weekly diff.
- The Evidence Record standard (ATTESTATION.md §7) and the attestation safeguard — the browse carries the same record, per page.
- The other four tools (except the two copy lines in §7).
- The free/paid boundary: the full downloadable register and the full Digest stay the paid product. The browse is the free public surface, paginated and capped.
- The submission blockers that are already open (category pick in the portal, video walkthrough URL — the video must now also demonstrate the browse, §8) and the still-open §22D prompts (D2, D4, D5, D8, D9, D10, D11, D12 — D7 is now the browse check, run live after the redeploy).
- No STANZA, credits, tokens, wallets, or payments anywhere. No clinical guidance. No local-inventory claims. No claim without its evidence record.

---

## 12. Decisions needed from the owner before the build

Beyond the plan tap itself, three things (all small; the build cannot proceed on the first two without an answer, the third is a confirm):

1. **Page size — confirm 20 (or pick another number).** The plan proposes 20 with the justification in §3. The only other number worth considering is 10 (matching the search cap). Anything above 20 weakens the no-download guarantee and needs a reason.
2. **The 63-record filter — name the question or filter that produced the 63.** The build verifies the browse reproduces exactly that count for that filter (see §2). If he cannot name it, the build proceeds with the per-filter totals as the mechanism and the 63 stays unplaced (recorded as such — not invented).
3. **Confirm the D7 change.** "Show me all the drugs in shortage." will no longer refuse — it will open the browse at page 1. This is already his "Browse only, no download" decision, restated here so the plan tap confirms it explicitly (it changes a submitted review test case from negative to positive).

**What the plan tap authorizes:** the build in §3–§10 only (code + tests + ZIP + iMac redeploy + re-verification). It does NOT authorize the portal submission (Phase 9, separate tap), a download/export, a change to the paid boundary, or any other surface.

---

*Plan written Nov 22, 2026. Sources read in full before writing: `PLAN.md` (v2.0 + addenda), `ATTESTATION.md`, `SUBMISSION.md`, `src/server.ts`, `src/shortages.ts`, `src/evidence.ts`, `src/comparison.ts`, `src/data.ts`, `src/pearls.ts`, `web/src/component.tsx`, `skills/pearls/SKILL.md`, `tests/inspector-checklist.md`, `tests/test-live.ts`, `tests/test-ui.ts`, `plugin.json`, `mcp.json`, `package.json`, `README-DEPLOY.md`, and the v1.2.1 submission ZIP manifest (44 files). Note: the task brief named `src/tools.ts` and `src/widget.tsx`; neither file exists — the tools live in `src/server.ts` and the widget in `web/src/component.tsx`. All figures are the real Nov 21 snapshot figures; no stats were invented.*
