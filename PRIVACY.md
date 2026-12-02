# Privacy — Pearls | ShortageSignal

**Last updated:** 2026-11-22. **Version:** 1.2.1.

Pearls | ShortageSignal is a read-only, source-backed drug-shortage
intelligence plugin. It has no accounts, no sign-in, and no auth
(`auth.type: "none"` in `mcp.json`).

## What the service receives

- **Your question, as a drug name.** When you ask about a drug, the
  drug name you typed is sent to the MCP server so it can look the
  record up in the weekly snapshot. Nothing else about your message
  is sent — no conversation history, no name, no contact details,
  no location, no device information.
- **Nothing else.** The server never asks for, receives, or stores
  any personal information. There is no way to create an account,
  and there is no payment flow.

## What the service logs

- **Query log (GA-01 `query_log.jsonl`).** Each tool call appends one
  line: the tool name, the drug-name argument, the number of rows
  returned, and the snapshot date. The log contains no user
  identifiers and no free-text question — only the drug name that was
  looked up. The log exists so Glenride can meter usage and keep the
  weekly snapshot series honest; it is never sold or shared.
- **Error log.** Server errors are logged for availability monitoring
  only. They contain no question text.

## What the service returns

- **Public data only.** Every answer comes from the weekly GA-01
  snapshot, built from two public sources: the openFDA Drug Shortages
  API and the ASHP Drug Shortages List. No private, patient, or
  proprietary data is involved. Every answer carries a Pearls
  Evidence Record — the claim, the source, the source record, the
  source dates, and the time Pearls verified it — so the user can
  trace any statement back to its supporting evidence.
- **Research context, not clinical guidance.** Every answer says so.
  Shortage listings do not establish whether a drug is available
  near you, and a drug missing from the snapshot is "not in this
  snapshot" — never "not in shortage."

## What the widget does

- The inline card (ChatGPT only) renders only the data the server
  already returned. It fetches nothing, stores nothing, sets no
  cookies, and runs no tracking. It has one link (the full analysis
  at pearls.dvaughnhouse.com) and one confirm check ("Did I get that
  right?"), which reports back to the model in the conversation only.

## Retention and sharing

- Snapshot data is weekly public data, retained as dated snapshot
  files for the comparison series.
- Query-log lines are retained as the metering record for the
  snapshot series. They are not shared with any third party.
- Nothing is sold. Nothing is used for advertising.

## Contact

Glenride — dvaughn@dvaughnhouse.com.
