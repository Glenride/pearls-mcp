/**
 * §22F — UI tests.
 *
 * - Bundle builds and contains the card strings.
 * - Widget resource serves with the MCP Apps MIME type (via client).
 * - Views render to HTML with live payloads (react-dom/server):
 *   drug found / not-found / ambiguous, snapshot, changes, search.
 * - No nested scrolling, no images, system font stack.
 * - UI failure fallback: render without data errors (live, §22A A11);
 *   server starts with no bundle (verified in the build smoke run).
 *
 * Run: npx tsx tests/test-ui.ts
 */
import { readFileSync } from "node:fs";
import { renderToString } from "react-dom/server";
import React from "react";
import { callTool, check, createClient, startServer, stopServer, summary } from "./helpers.js";
import { ChangesView, DrugView, SearchView, SnapshotView } from "../web/src/component.js";

const PORT = 8795;

/** React SSR inserts <!-- --> between text and expressions; strip them
 *  before asserting on rendered copy. */
function plain(html: string): string {
  return html.replace(/<!-- -->/g, "");
}

async function main() {
  console.log("== §22F UI tests ==");
  const bundle = readFileSync(new URL("../web/dist/component.js", import.meta.url), "utf8");
  check("F1 bundle built and non-trivial", bundle.length > 100_000, `${bundle.length} bytes`);
  check("F2 bundle contains the disclaimer line", bundle.includes("Research context, not clinical guidance"));
  check("F2b bundle contains the Evidence section", bundle.includes("Evidence") && bundle.includes("Verified by Pearls") && bundle.includes("View source record"));
  check("F3 bundle contains the full-analysis link", bundle.includes("https://pearls.dvaughnhouse.com"));
  check("F4 bundle contains the confirm check", bundle.includes("Did I get that right?"));
  check("F5 bundle has no nested scrolling", !/overflow\s*:\s*(auto|scroll)/.test(bundle));
  check("F6 bundle has no window.openai usage", !bundle.includes("window.openai"));
  check("F7 bundle uses the system font stack", bundle.includes("-apple-system"));

  const server = await startServer(PORT);
  const client = await createClient(PORT);
  try {
    const drug = await callTool(client, "get_drug_shortage_record", { generic_name: "Midazolam Hydrochloride Injection" });
    const snap = await callTool(client, "get_shortage_snapshot", {});
    const search = await callTool(client, "search_shortages", { query: "heparin" });
    const missing = await callTool(client, "get_drug_shortage_record", { generic_name: "Unobtainium" });
    const ambig = await callTool(client, "get_drug_shortage_record", { generic_name: "Calcium" });
    const pen = await callTool(client, "get_drug_shortage_record", { generic_name: "Penicillin G Benzathine Injection" });

    const drugHtml = plain(renderToString(React.createElement(DrugView, { payload: drug.structured })));
    check("F8 drug card renders name + status + dates", drugHtml.includes("Midazolam Hydrochloride Injection") && drugHtml.includes("Currently in shortage") && drugHtml.includes("2026-11-21"));
    check("F9 drug card carries the disclaimer", drugHtml.includes("Research context, not clinical guidance"));

    const missingHtml = plain(renderToString(React.createElement(DrugView, { payload: missing.structured })));
    check("F10 not-found card says 'Not in this snapshot' with the qualifier", missingHtml.includes("Not in this snapshot") && missingHtml.includes("does not mean the drug is not in shortage"));

    const ambigHtml = plain(renderToString(React.createElement(DrugView, { payload: ambig.structured })));
    check("F11 ambiguous card lists candidates and asks", ambigHtml.includes("Which record did you mean?") && ambigHtml.includes("Calcium Chloride"));

    const snapHtml = plain(renderToString(React.createElement(SnapshotView, { payload: snap.structured })));
    check("F12 snapshot card renders totals + change", snapHtml.includes("225 events") && snapHtml.includes("Currently in shortage") && snapHtml.includes("3 newly observed") && snapHtml.includes("no longer present"));

    const changesPayload = { ...(snap.structured as Record<string, unknown>) };
    const changesHtml = plain(renderToString(React.createElement(ChangesView, { payload: changesPayload })));
    check("F13 changes card renders counts + 'no longer present'", changesHtml.includes("no longer present in the current dataset") && changesHtml.includes("What changed since 2026-11-17"));
    // v1.2 — the updated list renders: updated count + a sample updated record with its change strings
    check("F20 changes card renders the updated list (names + change notes)", changesHtml.includes("54 updated") && changesHtml.includes("Promethazine Hydrochloride Injection") && changesHtml.includes("shortage reason") && changesHtml.includes("Hydroxocobalamin Injection") && changesHtml.includes("presentation status added: to_be_discontinued"));

    // v1.2.1 — the card renders the server-resolved record (regression:
    // the live card showed "not listed" rows for a record whose
    // Evidence section carried the same dates). Render from the
    // render tool's event_id-only result, not the data tool's copy.
    const penRender = await callTool(client, "render_shortage_widget", { kind: "drug", event_id: "GA01-penicillin-g-benzathine-injection" });
    const penPayload = penRender.structured.data as Record<string, unknown>;
    const penHtml = plain(renderToString(React.createElement(DrugView, { payload: penPayload })));
    check(
      "F21 drug card renders the resolved record's detail rows (4 / 2023-04-26 / 2026-11-06)",
      penHtml.includes("Penicillin G Benzathine Injection") && penHtml.includes(">4<") && penHtml.includes("2023-04-26") && penHtml.includes("2026-11-06") && !penHtml.includes("not listed"),
      penHtml.slice(0, 300)
    );
    // v1.2.1 — the guard: a found payload with an empty event shows
    // "data unavailable", never "not listed" rows.
    const brokenPayload = { ...(pen.structured as Record<string, unknown>), event: {} };
    const brokenHtml = plain(renderToString(React.createElement(DrugView, { payload: brokenPayload })));
    check(
      "F22 drug card with an empty event shows 'data unavailable', never 'not listed' rows",
      brokenHtml.includes("Shortage data unavailable") && !brokenHtml.includes("not listed")
    );

    const searchHtml = plain(renderToString(React.createElement(SearchView, { payload: search.structured })));
    check("F14 search card renders matches", searchHtml.includes("matching shortage event") && searchHtml.includes("Heparin"));

    // v1.1 — Evidence section on the cards
    check("F17 drug card renders the Evidence section (source link + record + verified date)", drugHtml.includes("Evidence") && drugHtml.includes("View source record") && drugHtml.includes("GA01-midazolam-hydrochloride-injection") && drugHtml.includes("Verified by Pearls"));
    check("F18 snapshot card renders the Evidence section", snapHtml.includes("Evidence") && snapHtml.includes("View source record") && snapHtml.includes("Verified by Pearls"));
    check("F19 changes card renders the Evidence section", changesHtml.includes("Evidence") && changesHtml.includes("Not verified:"));

    // Resource read: correct MIME + prefersBorder meta
    const res = await client.readResource({ uri: "ui://widget/pearls/v1.html" });
    const item = res.contents[0] as { mimeType?: string; _meta?: Record<string, unknown> };
    check("F15 resource MIME is text/html;profile=mcp-app", item.mimeType === "text/html;profile=mcp-app");
    check(
      "F16 resource _meta prefers border + inline display mode",
      (item._meta?.ui as { prefersBorder?: boolean })?.prefersBorder === true &&
        ((item._meta?.["openai/ui"] as { availableDisplayModes?: string[] })?.availableDisplayModes || []).includes("inline")
    );
  } finally {
    await client.close();
    await stopServer(server);
  }
  summary("§22F UI tests");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
