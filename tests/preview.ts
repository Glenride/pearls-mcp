/**
 * Dev-only preview: renders the real Pearls cards with LIVE data from the
 * running server, as a standalone HTML page the owner can open in a
 * browser — no ChatGPT account needed. Same views ChatGPT shows.
 *
 * Run: npx tsx tests/preview.ts
 * Output: ~/workspace/your_files/pearls-plugin-preview.html
 */
import { writeFileSync } from "node:fs";
import { renderToString } from "react-dom/server";
import React from "react";
import { callTool, createClient, startServer, stopServer } from "./helpers.js";
import { ChangesView, DrugView, SearchView, SnapshotView } from "../web/src/component.js";

const PORT = 8799;
const OUT = "/home/hatch/workspace/your_files/pearls-plugin-preview.html";

function plain(html: string): string {
  return html.replace(/<!-- -->/g, "");
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function section(title: string, question: string, answer: string, cardHtml: string): string {
  return `
  <section style="margin: 0 0 40px;">
    <h2 style="font-size: 15px; color: #16233d; margin: 0 0 4px;">${esc(title)}</h2>
    <p style="margin: 0 0 8px; font-size: 14px;"><strong>You:</strong> ${esc(question)}</p>
    <p style="margin: 0 0 12px; font-size: 14px; white-space: pre-wrap;"><strong>Pearls:</strong> ${esc(answer)}</p>
    <p style="margin: 0 0 8px; font-size: 12px; color: #64748b;">The card ChatGPT shows under that answer:</p>
    ${cardHtml}
  </section>`;
}

async function main() {
  const server = await startServer(PORT);
  const client = await createClient(PORT);
  try {
    const drug = await callTool(client, "get_drug_shortage_record", {
      generic_name: "Midazolam Hydrochloride Injection",
    });
    const search = await callTool(client, "search_shortages", { query: "heparin" });
    const snap = await callTool(client, "get_shortage_snapshot", {});
    const missing = await callTool(client, "get_drug_shortage_record", { generic_name: "Unobtainium" });
    const ambig = await callTool(client, "get_drug_shortage_record", { generic_name: "Calcium" });

    const parts: string[] = [];
    parts.push(section(
      "1 · One drug",
      "Is midazolam in shortage?",
      drug.text,
      plain(renderToString(React.createElement(DrugView, { payload: drug.structured })))
    ));
    parts.push(section(
      "2 · Search",
      "Find shortage information for heparin.",
      search.text,
      plain(renderToString(React.createElement(SearchView, { payload: search.structured })))
    ));
    parts.push(section(
      "3 · Overview",
      "What's the current drug shortage picture?",
      snap.text,
      plain(renderToString(React.createElement(SnapshotView, { payload: snap.structured })))
    ));
    parts.push(section(
      "4 · What changed",
      "What changed in the latest snapshot?",
      snap.text,
      plain(renderToString(React.createElement(ChangesView, { payload: snap.structured })))
    ));
    parts.push(section(
      "5 · Not found",
      "Is unobtainium in shortage?",
      missing.text,
      plain(renderToString(React.createElement(DrugView, { payload: missing.structured })))
    ));
    parts.push(section(
      "6 · Ambiguous",
      "Check the shortage for calcium.",
      ambig.text,
      plain(renderToString(React.createElement(DrugView, { payload: ambig.structured })))
    ));

    const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pearls | ShortageSignal — card preview (live data)</title></head>
<body style="margin:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#334155;">
<div style="max-width:640px;margin:0 auto;padding:24px 16px 48px;">
  <h1 style="font-size:20px;color:#16233d;margin:0 0 4px;">Pearls | ShortageSignal</h1>
  <p style="font-size:14px;color:#64748b;margin:0 0 24px;">Live preview — the same answers and cards ChatGPT will show, rendered from the Nov 21, 2026 snapshot. The buttons on the cards do nothing here; in ChatGPT they confirm the answer back to the model.</p>
  ${parts.join("\n")}
  <p style="font-size:12px;color:#64748b;">Preview generated ${new Date().toISOString()}. Data: FDA openFDA Drug Shortages API + ASHP Drug Shortages List. Research context, not clinical guidance.</p>
</div>
</body>
</html>`;
    writeFileSync(OUT, html);
    console.log(`preview written: ${OUT}`);
  } finally {
    await client.close();
    await stopServer(server);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
