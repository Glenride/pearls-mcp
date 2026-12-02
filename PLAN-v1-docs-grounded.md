# Pearls — Plugin — BUILD PLAN (docs-grounded)

**Status:** DRAFT for his review. **Build starts only on his tap.** No code in this plan is written yet; the first build attempt was stopped before it went down the wrong path (see §2).

**His orders, Nov 22, 2026:** back to v1 scope (drug-shortage data only); the app is Pearls, not Lisa (Lisa parked); a fresh plugin for ChatGPT AND Claude; read all the documentation first, create a plan, then build — build it right the first time, do not start building on the word "build" alone.

## 1. Documentation read (all of it, Nov 22, 2026)

- https://developers.openai.com/plugins — index: a plugin = skills + MCP server + optional UI; ChatGPT and Codex share one universal plugin directory.
- https://developers.openai.com/plugins/concepts/plugins — architecture: shapes are Skills only / MCP server only / Skills + MCP server / MCP server with UI. "Start with the smallest shape that supports your use cases."
- https://developers.openai.com/plugins/plan/use-case — brainstorm use cases: record support decisions (support / defer / intentionally exclude, with reasons); keep the inventory as the test plan; direct, indirect, edge-case, and out-of-scope requests.
- https://developers.openai.com/plugins/plan/tools — define tools: one tool per coherent user goal; record name, title, description, input schema, output schema, authorization, side effects, failure behavior; describe user intent, not implementation; annotations per actual behavior.
- https://developers.openai.com/plugins/quickstart — connect a custom MCP server (ChatGPT Plugins → Add custom MCP server → Create as a plugin → install → Work chat, @-invoke, verify). UI optional, not part of the quickstart.
- https://developers.openai.com/plugins/build/skills — SKILL.md frontmatter (name + description; description drives activation); instructions state inputs, steps, outputs, what must not be inferred, when to ask/stop/decline; keep concise, details in references/; dependency in agents/openai.yaml; test 5 cases (direct, indirect, incomplete → follow-up, should-not-activate, edge/no-invention).
- https://developers.openai.com/plugins/build/mcp-server — TypeScript SDK @modelcontextprotocol/sdk + zod; stable name + version; server instructions (key details in the first 512 characters); tools need title, description, input/output schemas, accurate annotations; structuredContent + content; no secrets in results; streamable HTTP at /mcp; verify with MCP Inspector; production endpoint must be stable public HTTPS (a tunnel does NOT satisfy public submission).
- https://developers.openai.com/plugins/build/chatgpt-ui — decoupled pattern (data tools return structuredContent with NO template; ONE render tool takes prepared data and returns the widget); new UI uses the MCP Apps standard bridge (`_meta.ui.resourceUri`, `ui/*` JSON-RPC over postMessage) — `window.openai` only for what the standard does not cover; component source separate from server (web/ React 19 + esbuild → dist/component.js); served as an MCP resource with MIME `text/html;profile=mcp-app` via `@modelcontextprotocol/ext-apps/server` registerAppResource; resource URI is a versioned cache key; CSP allowlists narrow; business data on the server, ephemeral presentation state in the UI, cross-session state on the server.
- https://developers.openai.com/plugins/build/plugins — packaging: portable `plugin.json` (Agent Plugins schema 1.0.0) at root + `skills/` + `mcp.json` + assets; OpenAI-specific presentation under `extensions.com.openai`; `mcp.json` declares the server (streamable-http, URL, `auth.type: "none"` for no-auth); local testing via a personal marketplace (`marketplace.json`); public submission through the portal to the universal directory.
- https://developers.openai.com/plugins/concepts/ui-guidelines — inline card for small structured data: max 2 primary actions, no deep navigation, no nested scrolling, no duplicate inputs; system fonts, system colors, brand accent only on primary buttons, WCAG AA contrast; ChatGPT appends the logo and app name — never put the logo in the response.
- https://developers.openai.com/plugins/reference — `_meta` fields: prefer `_meta.ui.resourceUri` over the `_meta["openai/outputTemplate"]` alias; `_meta.ui.visibility`; tool-invocation status text ≤ 64 chars; annotations (readOnlyHint / destructiveHint / openWorldHint) required; resource `_meta.ui.prefersBorder`, `_meta.ui.csp`, `_meta.ui.domain` (required at submission, unique per plugin), `_meta["openai/ui"].availableDisplayModes`.

Not read: the last 16 lines of the chatgpt-ui page (checkout-session field list) — no commerce in Pearls, immaterial. The MCP Apps specification itself (modelcontextprotocol.io) is referenced by the docs; the OpenAI pages above state the parts the build uses.

## 2. What the docs changed vs. the first build attempt

The first build (subagent, started 15:20 EST) was **stopped and closed at 15:24 EST** before it went down the wrong path. It was building from the Lisa pattern. The docs correct it in five places:

1. **UI bridge:** Lisa used the legacy `window.openai` bridge + `text/html+skybridge` MIME + a template on every tool. The docs say new UI uses the MCP Apps bridge + `text/html;profile=mcp-app`, and `window.openai` only for what the standard does not cover. Pearls needs nothing the standard does not cover, so it uses no `window.openai` at all.
2. **Decoupled pattern:** data tools carry NO template. One render tool owns the widget. Tool count is therefore **4 (3 data + 1 render)**, not 3.
3. **Package, not just a server:** the plugin is a portable folder (`plugin.json` + `skills/` + `mcp.json` + server + web/) — the zip ships the whole package, not a server alone.
4. **Skill is first-class:** per the docs, the skill is part of the package shape ("Skills and MCP server"), not an afterthought.
5. **Auth declared:** `auth.type: "none"` in `mcp.json` — public read-only data, no accounts, no auth. Previously undeclared.

Partial scaffold left by the stopped attempt (in `~/workspace/your_files/pearls-plugin/`): `package.json`, `tsconfig.json`, `.env.example`, `.gitignore`, `src/` (1 file), `test/` (empty), `widget/` (empty). The rebuild verifies or replaces every piece against this plan — nothing in it is assumed correct.

## 3. Use-case inventory (per the use-case doc)

| # | User goal | Example requests (direct / indirect) | Expected result | Capability | Support decision |
|---|-----------|--------------------------------------|-----------------|------------|------------------|
| 1 | Is this drug in shortage? | "Is midazolam in shortage?" / "Can I still get amoxicillin?" | Yes/no + status + snapshot date + sources | `search_shortages` / `get_drug_shortage` + render | **Support** |
| 2 | What is the current shortage picture? | "What's the latest drug shortage snapshot?" / "How many drugs are short right now?" | Totals by status + snapshot date + method line | `get_shortage_snapshot` + render | **Support** |
| 3 | What changed since last week? | "What changed in drug shortages this week?" | Headline change vs. prior snapshot + one teaser flag | `get_shortage_snapshot` + render | **Support** |
| 4 | Tell me about one drug's shortage | "Tell me about the heparin shortage" | One event: status, presentations, history | `get_drug_shortage` + render | **Support** |

**Intentionally excluded, with reasons (per the use-case doc):**
- General workflow help / project planning / cost estimates — Lisa's generalized tools; parked with Lisa. Out of scope for v1.
- Business-law / gov questions — not drug-shortage focused; the shortage-law slice (FD&C §506C, S. 2665) is a possible later add, not v1.
- Clinical guidance (what to prescribe, substitutes, dosing) — the data is research context only; the plugin must never give it. Every answer carries "research context, not clinical guidance."
- Full shortage lists / bulk export — the locked Oct 23 boundary: the full digest is the paid product; the plugin answers at public-summary level only.
- Anything requiring an account, payment, or token — no auth, no STANZA, no credits, no wallet in v1.

## 4. Tool definitions (per the define-tools doc)

All tools: authorization — none (public data, no accounts). Side effects — none (read-only; the only write is the query log, §5). Annotations on every tool: `readOnlyHint: true`, `destructiveHint: false`, `openWorldHint: false` (bounded local snapshot files, not the open internet). Every result returns `structuredContent` + `content` text. Tool-invocation status text ≤ 64 chars.

### `search_shortages` (data — NO template)
- Title: "Search drug shortages". Description: "Use when the user asks whether a drug is in shortage or wants to find shortage events by drug name. Returns public-summary matches only — never the full list."
- Input: `{ query: string (required, the drug name as the user wrote it), status?: "currently_in_shortage" | "to_be_discontinued" | "resolved" }`.
- Output: `{ snapshot_date, prior_snapshot_date, sources: ["FDA openFDA Drug Shortages API", "ASHP live list"], total_events, match_count, matches: [{ event_id, generic_name, status, presentation_count, first_posted_date, last_update_date }] (capped at 5, plus a count), teaser_flag }`.
- Failure: drug not found → `matches: []` + `not_found: "not in this snapshot"` — never "not in shortage." Snapshot files missing → plain error text, other tools keep working.

### `get_drug_shortage` (data — NO template)
- Title: "Get one drug's shortage". Description: "Use when the user asks about one specific drug's shortage — its status, presentations, and history. Call after search_shortages, or directly when the drug name is clear."
- Input: `{ drug: string (required) }`.
- Output: `{ snapshot_date, sources, event: { event_id, generic_name, rxcui, dosage_form, therapeutic_category, status, presentation_statuses, presentation_count, first_posted_date, last_update_date } | null, not_found?: "not in this snapshot" }`.
- Failure: not in the snapshot → `event: null` + the not-found wording; never an invented status.

### `get_shortage_snapshot` (data — NO template)
- Title: "Get the shortage snapshot". Description: "Use when the user asks for the current drug-shortage picture or what changed since the last snapshot."
- Input: `{}`.
- Output: `{ snapshot_date, prior_snapshot_date, sources, by_status: { currently_in_shortage, to_be_discontinued, resolved }, event_count, headline_change, method_line, teaser_flag }`.
- Failure: snapshot files missing → plain error text with the last-known date if one exists.

### `render_shortage_widget` (render — owns the template)
- Title: "Show the shortage card". Description: "Render the shortage answer as a card. Always call a data tool first (search_shortages, get_drug_shortage, or get_shortage_snapshot), then pass its result here. Takes prepared data only — no lookups, no business logic."
- Input: `{ kind: "drug" | "snapshot", data: object (the data tool's structuredContent) }`.
- Output: the same structuredContent back + short text. `_meta.ui.resourceUri: "ui://widget/pearls/v1.html"`.
- Failure: called without data-tool output → error text telling the model to call a data tool first.

## 5. MCP server

- TypeScript, `@modelcontextprotocol/sdk` + `zod`, Express, Streamable HTTP at `POST /mcp` (GET/DELETE → 405). Server name `pearls`, version `1.0.0`.
- Server `instructions` (key details in the first 512 characters): public-summary level only; every answer carries the snapshot date, the sources, and "research context, not clinical guidance"; never guess a missing value — one clarifying question; a drug not in the snapshot is "not in this snapshot," never "not in shortage."
- **Data:** reads the latest snapshot dir under `~/workspace/goals/glenride-weekly-drug-shortage-digest/files/snapshots/` (dated dirs; currently 2026-11-21 is newest, then 2026-11-17, 2026-11-07), resolved dynamically at startup. Files: `weekly_snapshot.json` + `shortage_events.json`. Tool shapes ported from `glenride-mcp-prototype/server.py` (the GA-01 prototype), cut to public-summary level.
- **Logging:** every query appended to the GA-01 `query_log.jsonl` in the existing format (tool, arguments, rows returned, snapshot date). Logging never breaks a query. Append only.
- **Listening behavior (no persona):** Pearls answers keep Lisa's protocol — repeat the question back, separate known from not-known, never guess, one clarifying question, widget check on every answer. No Lisa name, no she/her, no "who listens" branding. The behavior stays; the character is parked.
- **Claude:** the same server, same endpoint, as a remote MCP connector. Tools work headless (no UI) — the data tools carry no template, so the model completes the workflow without a component. The skill is part of the OpenAI package; Claude gets the server instructions + tool metadata.
- **Lucas separation, unchanged:** the plugin never touches the digest cron, the Monday digest, or Lenny delivery. Read-only on snapshots.

## 6. UI (inline card, per the UI doc + UI guidelines)

- **Decoupled:** only `render_shortage_widget` carries `_meta.ui.resourceUri`. Data tools carry none.
- **Layout:** `plugin-ui/server/` (MCP server) + `plugin-ui/web/` (component source: React 19 + esbuild → `dist/component.js`), per the doc's scaffold. Component served via `registerAppResource` from `@modelcontextprotocol/ext-apps/server`, MIME `text/html;profile=mcp-app` (`RESOURCE_MIME_TYPE`), URI `ui://widget/pearls/v1.html` — versioned, treated as a cache key; a breaking change publishes a new URI.
- **Bridge:** MCP Apps standard (`ui/*` JSON-RPC over postMessage) via `@modelcontextprotocol/ext-apps` App client. No `window.openai` calls.
- **Card contents:** drug name + status (or snapshot totals), snapshot date, sources, one teaser flag, method line, "research context, not clinical guidance" line, "Did I get that right?" check (modelContent / privateContent widget-state shape). Max 2 actions: "Open the full analysis" (opens pearls.dvaughnhouse.com) and "Ask a follow-up" (standard `ui/message`). No deep navigation, no nested scrolling, no duplicate inputs.
- **Style:** system fonts, system colors, brand accent on the primary button only, WCAG AA contrast. No logo in the response (ChatGPT appends it).
- **CSP:** no external domains — the component renders from the tool result only. `_meta.ui`: `prefersBorder: true`, `csp: {}` (empty allowlists), `domain` decided at submission (required, unique per plugin; defaults to `https://web-sandbox.oaiusercontent.com`). `availableDisplayModes: ["inline"]`.
- **State:** business data comes from tool results only. Ephemeral presentation state (e.g., selected row) lives in widget state, written after each meaningful change. No cross-session state.

## 7. Skill

`skills/pearls/SKILL.md` — frontmatter `name: pearls`, description: "Answer drug-shortage questions from the Pearls snapshot — is a drug in shortage, what's the current picture, what changed — and show the answer as a card." Body: when to use (any drug-shortage question); steps (1. call the matching data tool; 2. repeat the question back and separate known from not-known; 3. call `render_shortage_widget` with the result; 4. answer at public-summary level with snapshot date + sources + the research-not-clinical line); what must never be inferred (a missing drug is "not in this snapshot"; no clinical guidance; no full lists); when to ask (one clarifying question on an ambiguous drug name) or stop (non-shortage request → say so, offer the Digest link). Concise; the count method + snapshot provenance live in `references/method.md`. Dependency declared in `agents/openai.yaml` (type mcp, transport streamable_http, the production URL once set).

## 8. Packaging

```
pearls-plugin/
├── PLAN.md                  # this file
├── plugin.json              # portable manifest (Agent Plugins schema 1.0.0): name "pearls", version "1.0.0",
│                            # description, author Glenride, homepage pearls.dvaughnhouse.com,
│                            # license, keywords; extensions.com.openai: apps → ./.app.json,
│                            # interface (displayName "Pearls", short/long description, developerName Glenride,
│                            # category, capabilities, websiteURL, privacyPolicyURL, termsOfServiceURL,
│                            # defaultPrompt, brandColor, composerIcon + logo under ./assets/)
├── mcp.json                 # mcpServers.pearls: type "streamable-http", url https://<host>/mcp,
│                            # extensions.com.openai.auth: { type: "none" }
├── .app.json                # registered MCP server mapping (plugin_asdk_app ID, obtained at connection time)
├── skills/pearls/           # SKILL.md + references/method.md
├── agents/openai.yaml       # skill → MCP server dependency
├── server/                  # MCP server (package.json, tsconfig.json, src/server.ts, src/pearls.ts, src/logging.ts)
├── web/                     # component source (package.json, tsconfig.json, src/component.tsx, dist/component.js)
├── tests/                   # Inspector checklist + live test script
├── assets/                  # icon + logo (needed before submission)
├── README.md                # run/test, ChatGPT dev-mode setup, Claude connector setup
├── PRIVACY.md               # only the question text leaves the server; no PII; public-source snapshot data
└── SUBMISSION.md            # directory submission steps (his tap)
```

Zip: `pearls-plugin-v1.zip` — the whole package, excluding `node_modules`.

## 9. Test plan (docs + his discipline)

1. **MCP Inspector** (`npx @modelcontextprotocol/inspector`, Streamable HTTP, local `/mcp`): init succeeds; server instructions + tool list correct; every tool called with representative AND invalid inputs; schemas, results, errors, annotations verified.
2. **Live tests 15/15:** shortage lookup found + not-found, status filter, snapshot totals, headline change, snapshot date + sources on every answer, teaser-flag rule (one only), known/not-known separation, one clarifying question, render tool after data tool, render tool without data (error), widget read-back.
3. **Failure paths 3/3:** snapshot files missing → says so plainly, other tools keep working; drug not found → "not in this snapshot," no invented status; stale snapshot → answer carries the snapshot date and says so.
4. **Skill tests, 5 cases** (per the skills doc): direct request, indirect request, incomplete input → follow-up, request that should NOT activate the skill, edge case where the skill must not invent information.
5. **ChatGPT live connection** (quickstart flow: Plugins → Add custom MCP server → Create as a plugin → install → Work chat @-invoke) — needs his account; his tap.
6. **Claude headless check:** same server as a remote MCP connector; the 3 data tools answer without UI.
7. **Zip check:** `pearls-plugin-v1.zip` unpacks clean, `npm install` + `npm run build` pass from the unpacked copy.

## 10. Open questions / his taps, in order

1. **Plan tap** — build starts. (This turn: plan only, no build.)
2. **Production endpoint** — the MCP server needs a stable public HTTPS endpoint for public submission; a tunnel does not satisfy it. Proposal (homelab-first): the iMac behind Cloudflare at `pearls-mcp.dvaughnhouse.com`. Needs his tap; dev uses a tunnel.
3. **Privacy + terms URLs** for the manifest — a hosted privacy page is needed before public submission.
4. **brandColor + icon/logo assets** for the manifest interface (pick from the Pearls web app palette).
5. **Category** — from the submission portal's list at submission time (placeholder: Productivity).
6. **Dev-mode tunnel test tap, ChatGPT connection tap, directory submission tap** (unchanged rule: deploy/submit stay his).

## 11. Verification & test protocol

Every claim in this plan traces to a doc page in §1 or a live check listed here: snapshots verified Nov 22 (dirs 2026-11-07 / 2026-11-17 / 2026-11-21; Nov 17 snapshot: 226 events, 68 current / 152 to be discontinued / 6 resolved; GA-01 MCP v1.0 live, tests 17/17). After the build: `npm run build` clean, Inspector pass, 15/15 + 3/3 + 5 skill cases, widget read back, zip packaged from a clean unpack. No step is called done without the test output.
