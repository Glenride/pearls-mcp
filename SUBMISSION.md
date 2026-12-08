# Submission — Pearls | ShortageSignal

**Status: submission package ready (v1.2.2-submission zip). NOT submitted.
The portal steps need the owner's OpenAI platform account. Every step
needs the owner's explicit tap (plan §24 / §25 Phase 9).**
**Update Dec 7 2026 (v1.2.2, Dec 6 identity sweep):** Descriptions aligned to the Dec 6 Glenride hierarchy — top description now "Pearls, a framework within SpinWave, searches and analyzes reported drug shortages…"; longDescription opens "ShortageSignal, the first application of Pearls within SpinWave…"; chatgpt-app-submission.json description synced (category NEWS unchanged; plugin.json interface.category "Data & Analytics" unchanged). README.md + skills/pearls/SKILL.md "four product lines" framing replaced with the hierarchy (ShortageSignal is Pearls' first application). No tool names, schemas, annotations, or behavior changed. ZIP rebuilt: `pearls-plugin-v1.2.2-submission.zip`, 376,555 bytes, 55 files, SHA-256 `9c84452bf70e86712a9943682d57e66037d967b6a6772d7a846869442bb04252`. NOT submitted — owner uploads this ZIP to the existing v1.2.2 draft and submits for review. Still owed: video walkthrough URL (review.demo_recording_url).
**Update Nov 29 2026 (v1.2.2):** External submission audit applied. Category is NOT a `plugin.json` field — it lives in `chatgpt-app-submission.json` (`app_info.category`), now created with category **NEWS** (OpenAI's enum has no Healthcare or Data & Analytics; NEWS fits monitoring publicly reported information). Query logging removed from the tool path so `readOnlyHint: true` is accurate (tools perform no writes). `agents/openai.yaml` reconciled to https://pearls-mcp.glenride.com/mcp (was the old dvaughnhouse endpoint). Record tool renamed `get_supply_record` → `get_drug_shortage_record` everywhere; widget kind `"supply"` → `"drug"`. Tool descriptions, server instructions, and skill rewritten to explicit drug-shortage-intelligence framing with tool-selection boundaries; "Can I still get amoxicillin?" removed as a skill activation example. Version bumped to 1.2.2. Tests included in the ZIP. ZIP: `pearls-plugin-v1.2.2-submission.zip`.
**Update Nov 23 14:21 EST:** name + description rewritten (the portal AI still could not confirm Data & Analytics) and all site URLs moved to pearls.glenride.com (the site moved off dvaughnhouse.com). `plugin.json` displayName is now "Pearls ShortageSignal" (was "Pearls"); the top-level description and longDescription now lead with the main purpose in plain data terms ("drug-shortage data and analytics … queries a weekly dataset … reports the numbers, the status, and the source"), with evidence/attestation as supporting detail; keywords add "drug shortage data" + "data analytics"; author/homepage/privacy/support/terms/website URLs are all https://pearls.glenride.com (+ /privacy, /terms). shortDescription unchanged ("Drug shortage data & analysis", 29 chars). ZIP rebuilt to 347,872 bytes, 42 files, version stays 1.2.1, plugin.json + mcp.json re-validated against the official schemas (both VALID, exactly 1 MCP server). The owner uploads THIS ZIP; the portal re-reads the metadata and the category should auto-confirm as Data & Analytics. The portal's privacy-policy auto-assessment could not complete — it goes to manual review ("Feel free to submit for additional review"); the privacy URL in the package is now the live https://pearls.glenride.com/privacy.

## Current portal (verified live 2026-11-22, developers.openai.com/plugins/deploy/submission)

- **Portal:** platform.openai.com → Plugins page → **Upload new or existing plugin**. Upload the ZIP (`pearls-plugin-v1.2.1-submission.zip`); the draft opens after validation. The portal is NOT chatgpt.com and NOT developer mode.
- **After upload:** Metadata & Skills (fix Issues, upload a corrected ZIP if needed) → MCPs (Connect the server, complete domain verification, wait for the tool scan) → Review details (reviewer credentials only if sign-in is required — none here; test cases + video + release notes) → **Submit for review** (policy attestations) → track under Review status → once approved, **Publish plugin** (owner chooses when).
- **Domain verification: LIVE Nov 23 13:33 EST.** The portal issued the challenge token
  `OIcM-9KO1kKgs8BP_ruRrOd63UhnJLJuX4wwleu4kQ4` and it is hosted as plain text at
  `https://pearls-mcp.dvaughnhouse.com/.well-known/openai-apps-challenge`, served by a
  route added to `src/server.ts` (hardcoded token, public by design — if the portal ever
  issues a new token, update the literal in server.ts and redeploy). Verified live from
  the iMac: HTTP 200, `Content-Type: text/plain`, body is the exact token. `/health` still
  200 (pearls 1.2.1) and MCP initialize still returns pearls 1.2.1 after the restart.
  The portal step now is: click verify/retry on the domain-verification challenge.
- **App ID:** the `plugin_asdk_app...` ID is the technical ID of the PERSONAL connection in the owner's ChatGPT (visible in the browser URL when the plugin is open). It is NOT needed for the directory submission — the portal identifies the plugin from the uploaded ZIP + the dashboard MCP connection. Do not put it in the submission ZIP. (The old instruction to fill it into `.app.json` was for the local @plugin-creator flow.)
- **ZIP rule (portal, current):** a ZIP containing app references (`apps` / `.app.json`) or lifecycle hooks CANNOT be submitted. The submission ZIP excludes `.app.json` and `plugin.json` carries no `apps` field. The `.app.json` file stays in the source dir for the local/personal connection only.

## Pre-submission checklist

- [x] **Production endpoint verified.** `mcp.json` + `plugin.json` + `agents/openai.yaml` point at `https://pearls-mcp.dvaughnhouse.com/mcp`. Verified live 2026-11-22 from the iMac: `/health` returns `{ok:true,app:"pearls",version:"1.2.1"}` (container + public endpoint); MCP initialize returns serverInfo `pearls` 1.2.1; tools/list returns the 4 tools; the live Penicillin G Benzathine card in ChatGPT (Nov 22 18:50) proves the tools answer against snapshot 2026-11-21.
- [x] **Snapshot store on the server.** iMac `/home/housedv/projects/pearls-plugin/snapshots` (2026-11-07, 2026-11-17, 2026-11-21 — newest wins automatically, re-read on every tool call). Monday sync is Step 5b of the digest cron.
- [x] **Privacy page published** at `https://pearls.dvaughnhouse.com/privacy` (200, verified live; `/privacy` 308-redirects to `/privacy/`).
- [x] **Terms page published** at `https://pearls.dvaughnhouse.com/terms` (200, verified live; `/terms` 308-redirects to `/terms/`).
- [x] **Brand assets approved and placed** in `assets/logo/` and `assets/icons/` (logo + composer icon). The real Pearls mark, approved by him Nov 22 16:56 EST. `plugin.json` declares `logo` (`./assets/logo/pearls-logo-1024.png`, 175,372B) + `composerIcon` (`./assets/icons/pearls-icon-512.png`, 79,353B); the 256px under-10KB icon (`pearls-icon-256-under-10kb.png`, 9,708B) is in the ZIP for the ChatGPT icon field. `brandColor` `#16233d`.
- [x] **plugin.json validates against the Agent Plugins schema** (`https://agent-plugins.org/schemas/1.0.0/plugin.schema.json`, 0 errors, checked 2026-11-22 with jsonschema). Fixed for submission: `$schema` corrected to the agent-plugins.org const; `author` changed from a string to an object `{name:"Glenride",url:"https://pearls.dvaughnhouse.com"}`; `shortDescription` shortened to 28 chars ("Source-backed drug shortages", limit 30); `apps` reference removed; `capabilities` added (the 4 tools); `supportURL` set to `https://pearls.dvaughnhouse.com`; `review` added (5 positive + 3 negative test cases from §22D, `commerce:false`); `publication.release_notes` added (real v1.2.1 changelog). **mcp.json fix Nov 23 13:30:** the first ZIP upload was rejected ("Plugin-level test_cases require exactly one MCP server") because `mcp.json` was missing its required `$schema` and carried a disallowed `extensions` (auth) object inside the server entry — the portal did not count the one pearls server. `mcp.json` rewritten to the documented format (`$schema` + `mcpServers.pearls` with only `type` + `url`; auth is set to None in the portal, not in `mcp.json`); both files re-validated against their official schemas with jsonschema (plugin.json VALID, mcp.json VALID, exactly 1 server, test_cases 5+3). ZIP rebuilt to 389,515 bytes, 44 files, `plugin.json` unchanged; the parked `PLAN-v1.3-browse.md` excluded.
- [x] **Category declared in `chatgpt-app-submission.json`** (v1.2.2). Category is a submission-import field (`app_info.category`), NOT a `plugin.json` field. OpenAI's enum: BUSINESS, COLLABORATION, DESIGN, DEVELOPER_TOOLS, EDUCATION, ENTERTAINMENT, FINANCE, FOOD, LIFESTYLE, NEWS, PRODUCTIVITY, SHOPPING, TRAVEL — no Healthcare, no Data & Analytics. Chosen: **NEWS** (monitors publicly reported information, tracks weekly changes, evidence-backed reporting).
- [ ] **`review.demo_recording_url` in `plugin.json`.** Required for MCP review. No video walkthrough exists yet. **Owner must record/provide one** (demonstrate the test cases + plugin functionality) and supply an accessible recording URL.
- [ ] **§22D ChatGPT response tests** (`tests/inspector-checklist.md`) run live in ChatGPT on the deployed endpoint. PASSED: D1 (penicillin card, re-test Nov 22 18:50 — card shows the real values), D3 + D6 (amoxicillin + EpiPen absent, Nov 22 17:20). STILL OPEN: D2, D4, D5, D7, D8, D9, D10, D11, D12. The 5 positive + 3 negative test cases in `plugin.json` are drawn from §22D (D1, D2, D3, D6, D10 positive; D7, D8, D5 negative) — they are submitted as the review team's test cases, NOT marked green until run.
- [ ] **Claude connector check** on the deployed endpoint (remote MCP connector, no auth) — headless validation already passes locally (§22G in `tests/test-live.ts`).
- [ ] **Portal upload + MCP connect + domain verification + Submit for review.** Needs the owner's OpenAI platform account (platform.openai.com) — organization + verified developer identity + individual/business verification. The submission ZIP is ready: `~/workspace/your_files/pearls-plugin-v1.2.2-submission.zip` (v1.2.2, no `.app.json`, no `dist/`, no `node_modules/`; includes `chatgpt-app-submission.json` with category NEWS and the `tests/` directory; displayName "Pearls ShortageSignal", all site URLs https://pearls.glenride.com).

## ChatGPT — directory submission

1. Complete the pre-submission checklist above (category pick + video URL are the two owner inputs; the rest is done).
2. In the owner's OpenAI platform account, open platform.openai.com → Plugins → **Upload new or existing plugin** → choose the verified Developer identity → upload `pearls-plugin-v1.2.1-submission.zip` → the draft opens after validation.
3. Metadata & Skills: resolve any Issues (upload a corrected ZIP if needed). MCPs: Connect the server (`https://pearls-mcp.dvaughnhouse.com/mcp`, auth none), complete the domain-verification challenge, wait for the tool scan (4 tools), resolve Issues.
4. Review details: confirm the imported test cases + release notes; enter reviewer credentials only if sign-in is required (none — no auth). Add the video walkthrough URL.
5. Select the draft → **Submit for review** → complete the policy attestations. Track under Review status. Once approved, the owner chooses when to **Publish plugin**.
6. Track the submission; record the outcome in the audit log.

## Claude — connector

No directory submission is involved. Add the production MCP server as
a remote connector in Claude (custom connector, server URL, no auth)
and verify the four tools answer. The server works headless; the widget
is ChatGPT-only presentation.

## What must never happen at submission

- No STANZA, credits, tokens, wallets, or payments anywhere in the
  package or listing.
- No clinical-guidance claims; no local-inventory claims.
- No claim without its evidence record — every tool result carries
  `evidence` (source, source record, source dates, verified_at);
  never present a claim the sources do not support.
- No full drug lists in any public copy — public-summary level only.
- No invented stats, testimonials, launch dates, or prices.
