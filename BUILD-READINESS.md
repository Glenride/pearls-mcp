# Pearls ShortageSignal — Build-Readiness Review

**Date:** Nov 22, 2026. **Reviewer:** Janine. **Controlling spec:** `PLAN.md` (v2.0 master plan, ChatGPT-authored, supplied by D'Vaughn). **Verdict: GO** — build per the plan's §25 phase sequence, with the findings below. No blocking gaps. One behavior correction and one rewrite are required; the rest is reuse or new construction.

## 1. Data — verified live Nov 22

- Snapshot dirs: `2026-11-07` (231 events), `2026-11-17` (226), `2026-11-21` (225, newest). Schema identical across all three: `confidence, dosage_form, event_id, first_posted_date, generic_name, last_update_date, presentation_count, presentation_statuses, resolved_date, rxcui, shortage_reason, sole_source_stated, source_id, source_url, status, therapeutic_category`. Every v2 §7 provenance field is present.
- `weekly_snapshot.json` top keys: `asset_id, deltas_vs_prior, notes, prior_snapshot_date, snapshot_date, sources`. There is **no top-level `event_count`** — counts must be derived from the events file and the source entries. `by_status` lives inside the `openfda_shortages` source entry; the `ashp_live` source entry carries no totals. Event-file counts (231/226/225) vs. openFDA `total_records` (1598/1583/1581) are different grains (events vs. presentations) — the method line must explain this.
- **Precomputed deltas are a trap:** `deltas_vs_prior` exists in all three weekly files (`ashp_new, fda_new_current, fda_resolved`), but every file lists `prior_snapshot_date: 2026-11-02` and no `2026-11-02` dir exists. Those deltas compare against Nov 2, not against the previous snapshot. The comparison engine must **diff the two latest dated dirs directly** and must never present `deltas_vs_prior` as week-over-week change.
- **Event matching is feasible:** `event_id` is stable (`GA01-<slug>`), zero duplicates in Nov 21. Overlap Nov 17 ∩ Nov 21 = 222; new in Nov 21 = 3; gone from Nov 17 = 4. Overlap Nov 7 ∩ Nov 17 = 221; new = 5; gone = 10. Real change data exists for the comparison engine to work with.
- Comparison baseline: "previous snapshot" = previous dated directory (Nov 17 when current is Nov 21), never the `prior_snapshot_date` field.

## 2. Existing code — what is reusable, what must be rewritten

### GA-01 MCP prototype (`glenride-mcp-prototype/server.py`, Python, stdio, v0.1.0-prototype)
- **Reuse the semantics, port the code.** Its 3 tools map 1:1 to the v2 plan's data tools (`search_shortages, get_drug_shortage, get_shortage_snapshot`); search already returns `count + total_matching` with a cap (default 10, max 50); logging format confirmed (`ts, tool, arguments, rows_returned, snapshot_date`, never breaks a query).
- **`list_new_and_resolved` is NOT the comparison engine.** It filters by created/resolved date windows within one snapshot and reads the precomputed deltas. Cross-snapshot event matching must be built new (`comparison.ts`).
- **`get_concentration` is OUT** — not in the v2 plan; do not port it.
- **Defect to fix in the port:** `get_drug_shortage` returns the FIRST substring match. The v2 plan requires collecting all matches and asking one clarifying question on ambiguity.

### Stopped-attempt scaffold (`pearls-plugin/`)
- `package.json`: valid base (`@modelcontextprotocol/sdk ^1.17.0`, express, cors, zod, tsx, typescript; scripts build/dev/start/test). **Missing:** `@modelcontextprotocol/ext-apps` (MCP Apps UI), `react` + `esbuild` (web/ component). No `plugin.json`, `mcp.json`, `.app.json`, `skills/`, `agents/`, `web/`, `tests/`, `assets/`, README/PRIVACY/SUBMISSION.
- `src/data.ts` (17 KB): **largely reusable** — snapshot discovery (latest dir, env overrides), interfaces, teaser flag, headline change, totals, footer, `logQuery` (GA-01 format). **One behavior correction required:** it implements "repeat the question back" (`reflectQuestion`). The v2 plan §9 Principle 1 says answer first — do NOT repeat the question. Cut `reflectQuestion` from the answer path (keep known/not-known separation and the one-clarifying-question rule).
- `src/server.ts` (6.75 KB): **REWRITE, do not patch.** It is built on the legacy pattern the docs superseded: `text/html+skybridge` MIME, `_meta["openai/outputTemplate"]` on every data tool (violates the decoupled pattern), no `outputSchema`, no annotations, no server instructions, no render tool. It also `readFileSync`s `widget/pearls.html` at import — `widget/` is empty, so the server as written crashes on startup.
- `widget/` empty, `test/` empty. The earlier monitoring event claiming `widget/pearls.html` was written is not borne out on disk — nothing there.

## 3. What must be built new

- `comparison.ts` — snapshot diff by `event_id`: newly observed, status changes, updated events, resolved (only when source data says resolved — disappearance is "no longer present," never "resolved"), removed records, uncertain/unmatched records, comparison methodology + limitations in every change answer (§8).
- `server.ts` (rewrite) — 4 tools per §12 (3 data + `render_shortage_widget`, kind `drug | snapshot | changes`), `outputSchema` on every tool, annotations, server instructions (§14), MCP Apps UI resource (`text/html;profile=mcp-app`, versioned URI `ui://widget/pearls/v1.html`).
- `skills/pearls/SKILL.md` + `references/method.md` + `agents/openai.yaml` (§17).
- `web/` component (§21) — React + esbuild, MCP Apps bridge only, no `window.openai`; built in Phase 6, only after core tools pass validation.
- Package files: `plugin.json`, `mcp.json` (auth `none`), `.app.json`, README, PRIVACY, SUBMISSION (§20).
- Tests per §22 A–H (Inspector + live + comparison + skill 5 cases + UI + Claude headless + clean-package). ChatGPT live connection and public submission stay his taps.

## 4. Decisions recorded (do not re-open without his word)

- Brand: **Pearls | ShortageSignal** — Pearls is the brand, ShortageSignal is the product, Drug Shortage Intelligence is the category. Server name stays `pearls`. Tagline: "Know what's in shortage. Understand what's changing."
- Voice: professional, calm, analytical, evidence-oriented — NOT Lisa's listener persona, NOT the repeat-the-question behavior.
- Logging: keep the GA-01 `query_log.jsonl` format (tool + arguments + rows + snapshot date). The v2 §16 "avoid unnecessary user query text" is satisfied because the only query text logged is the drug-name argument itself — the necessary input, not conversation, no user identifiers. This log is also the metering record for the sell-readiness gates (30 days of query-log data).
- Production endpoint: `pearls-mcp.dvaughnhouse.com` proposed (§24), **not yet verified** (DNS/hosting). Dev uses localhost + tunnel. Production deploy is Phase 8/9, his tap — the build does not deploy.
- Brand assets (logo, icons, brandColor) do not exist yet — Phase 1/8 item; build proceeds, assets flagged as open.

## 5. Risks

- **Stale `prior_snapshot_date`:** any code that trusts it for comparison will compare against the wrong baseline. Comparison uses dated dirs only (§1).
- **ASHP source has no totals:** snapshot totals come from the openFDA source entry + the events file; the answer must say so rather than present a single blended total as if both sources contributed equally.
- **Ambiguous drug names:** the prototype's first-match behavior must not survive the port — ambiguity asks one question (§12).
- **Snapshot freshness:** the newest snapshot is Nov 21, 2026; the server must disclose the snapshot date and its age on every answer, and fall back to a valid prior snapshot with disclosure if the newest is invalid (§15).
