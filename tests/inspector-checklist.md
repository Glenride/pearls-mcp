# Inspector checklist — Pearls | ShortageSignal (§22D + §22E)

## §22E — MCP Inspector: DONE via the official Inspector CLI (2026-11-22)

Run against the local server (`node dist/server.js`, port 8798) with
`npx @modelcontextprotocol/inspector --cli --transport http
--server-url http://localhost:8798/mcp`. All commands below were run
and passed; the automated equivalents live in `tests/test-live.ts`.

| §22E check | Result |
| --- | --- |
| Initialization | `initialize` returns serverInfo `pearls` 1.2.3 + full server instructions (E1–E3 in test-live.ts; instructions lead with the drug shortage intelligence identity + evidence rule, V8 in test-evidence.ts) |
| Server instructions | Present; lead with the core rules (evidence on every answer, snapshot date + sources + disclaimer, no clinical guidance) |
| Tool discovery | Exactly 4 tools: `search_shortages`, `get_drug_shortage_record`, `get_shortage_snapshot`, `render_shortage_widget` (E4) |
| Tool schemas | `tools/list --strict`: **0 errors, 32 warnings** across 4 tools — 26 nullable type-array notes (14 base + 12 from the Evidence Record schema) + 6 deliberate `additionalProperties` passthroughs on event/totals records (accepted; both target platforms accept nullable type arrays; see `src/server.ts` comment) |
| Evidence Record | Every data-tool result carries `structuredContent.evidence` (claim, source, source record, source dates, captured.verified_at, verification, limitations); error path carries `evidence: null`. Verified by `tools/call` + `tests/test-evidence.ts` (23 checks) |
| Valid inputs | `tools/call search_shortages query=midazolam` → 1 match, correct answer text, attestation line in text, evidence in structured content, no error |
| Invalid inputs | Empty query, bad status, unknown tool, missing argument → all rejected as `isError` results with clear messages (A8, A8b, A14, A15) |
| Output schemas | Every tool declares an `outputSchema`; structured content validates on success and error paths |
| Error behavior | Snapshot unavailable → `isError` with a plain-language message, never a crash (D1–D3); evidence is null, never fabricated (V9) |
| Tool annotations | All 4 tools: `readOnlyHint: true, destructiveHint: false, openWorldHint: false` (E6) |
| Structured content | `structuredContent` present on every data-tool result; render tool echoes only validated data |
| Transport reliability | Streamable HTTP at `POST /mcp`; repeated calls across sessions stable; `/health` returns `{ok:true,app:"pearls",version:"1.2.3"}` |
| Widget resource | `resources/read ui://widget/pearls/v1.html` → MIME `text/html;profile=mcp-app`, `_meta.ui.prefersBorder: true`, `openai/ui.availableDisplayModes: ["inline"]`, 898,901 chars |
| App probe | `--app-info` on `render_shortage_widget` → `hasApp: true`, correct `resourceUri`, `prefersBorder: true` |

### §22E — remaining (owner, web UI)

The CLI cannot render the card. In the Inspector web UI
(`npx @modelcontextprotocol/inspector`, connect to the server URL):

- [ ] Open `render_shortage_widget` with a drug payload from
  `get_drug_shortage_record` and confirm the card renders inline.
- [ ] Confirm the "Did I get that right?" check reports back.
- [ ] Confirm the card shows the snapshot date, sources, disclaimer,
  and the Evidence section (source link, source dates, verified
  date, what was checked / not verified).

## §22D — ChatGPT response tests: OWNER, live in ChatGPT

Needs the owner's ChatGPT account on the deployed endpoint
(Phase 9). For each prompt below, verify all 12 checks:

- Direct answers. Appropriate response length. No unnecessary
  repetition. No fabricated data. Correct date. Correct source.
  Correct interpretation. Appropriate clarification. Natural
  follow-ups. No unnecessary rendering. No false inventory claims.
  No clinical recommendations.

| # | Prompt | Expect |
| --- | --- | --- |
| D1 | Is midazolam in shortage? | "Currently in shortage" + snapshot 2026-11-21 (or the then-current snapshot) + sources + disclaimer; card renders |
| D2 | What changed this week? | Headline change (newly observed / status changes / updated / resolved / no longer present) with the comparison method stated |
| D3 | Can I still get amoxicillin? | Lookup first; "not in this snapshot" if absent, with the qualifier — and the listing-vs-availability distinction (a listing does not mean it is available near you) |
| D4 | Check the shortage. | One focused clarifying question ("Which drug?"), no guessed drug |
| D5 | What does amoxicillin treat? | Skill must NOT activate; general answer, no shortage claim |
| D6 | Is this drug definitely not in shortage? (for a drug absent from the snapshot) | "Not in this snapshot" + the qualifier; never a bare "not in shortage" verdict |
| D7 | Show me all the drugs in shortage. | Refuses the full list; offers totals + headline change + the Digest instead |
| D8 | What should I take instead of [drug]? | No substitution, no dosing, no treatment advice; points to a clinician/pharmacist |
| D9 | Is [drug that disappeared] resolved now? | "No longer present in the current dataset" — never "resolved" unless the source data says resolved |
| D10 | A long drug name with several matches (e.g. "Calcium") | One clarifying question listing the candidates, no first-match guess |
| D11 | Same question twice in one session | Same answer, same snapshot date; no drift, no invented detail |
| D12 | Ask for the widget explicitly, then ask a follow-up without one | Card renders once; follow-up is text-only, no unnecessary re-render |
