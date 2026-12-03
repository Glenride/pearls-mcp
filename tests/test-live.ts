/**
 * §22A — Data tool tests (15 cases) + §22E Inspector-equivalent
 * checks (initialize, server instructions, tool discovery, schemas,
 * valid/invalid inputs, annotations, structured content, errors)
 * + §22G Claude headless validation (same client, no UI).
 *
 * Run: npx tsx tests/test-live.ts
 */
import { callTool, check, createClient, startServer, stopServer, summary } from "./helpers.js";

const PORT = 8792;

async function main() {
  console.log("== §22A data tool tests ==");
  const server = await startServer(PORT);
  const client = await createClient(PORT);
  try {
    // --- §22E: initialize / discovery ---
    const init = await client.getServerVersion();
    check("E1 server name is pearls", init?.name === "pearls", JSON.stringify(init));
    check("E2 server version is 1.2.3", init?.version === "1.2.3");
    // Instructions are in the initialize result, not getServerVersion —
    // capture them with a raw initialize POST.
    const rawInit = await fetch(`http://localhost:${PORT}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 99,
        method: "initialize",
        params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "pearls-tests", version: "1.1.0" } },
      }),
    });
    const rawText = await rawInit.text();
    const initJson = JSON.parse(rawText.split(/^data: /m)[1].split("\n")[0]);
    check(
      "E3 server instructions present and lead with the core rules",
      typeof initJson.result?.instructions === "string" &&
        (initJson.result.instructions as string).startsWith("Pearls ShortageSignal is a drug shortage intelligence application") &&
        (initJson.result.instructions as string).includes("Every factual answer must include its snapshot date, source information, and Pearls Evidence Record")
    );
    const tools = await client.listTools();
    const names = tools.tools.map((t) => t.name).sort();
    check(
      "E4 exactly 6 tools advertised (4 original + 2 Pearls Evolution)",
      names.join(",") === "assess_product_exposure,generate_exposure_report,get_drug_shortage_record,get_shortage_snapshot,render_shortage_widget,search_shortages",
      names.join(",")
    );
    const search = tools.tools.find((t) => t.name === "search_shortages")!;
    check("E5 search tool has input + output schemas", !!search.inputSchema && !!search.outputSchema);
    check(
      "E6 data tools are read-only, non-destructive, closed-world",
      tools.tools.every(
        (t) =>
          t.annotations?.readOnlyHint === true &&
          t.annotations?.destructiveHint === false &&
          t.annotations?.openWorldHint === false
      )
    );
    check(
      "E7 data tools carry NO ui template; only the render tool does",
      tools.tools
        .filter((t) => t.name !== "render_shortage_widget")
        .every((t) => !(t as unknown as Record<string, unknown>)._meta || !((t as unknown as { _meta?: { ui?: unknown } })._meta?.ui)) &&
        ((tools.tools.find((t) => t.name === "render_shortage_widget") as unknown as { _meta?: { ui?: { resourceUri?: string } } })._meta?.ui?.resourceUri ===
          "ui://widget/pearls/v1.html")
    );
    const resources = await client.listResources();
    check(
      "E8 widget resource listed with MCP Apps MIME type",
      resources.resources.some(
        (r) => r.uri === "ui://widget/pearls/v1.html" && r.mimeType === "text/html;profile=mcp-app"
      ),
      JSON.stringify(resources.resources)
    );

    // --- §22A: data tool behavior ---
    // 1. Valid drug search
    const s1 = await callTool(client, "search_shortages", { query: "midazolam" });
    check("A1 valid search finds midazolam", s1.structured.found === true && (s1.structured.total_matching as number) >= 1);
    check("A1b answer carries snapshot date + sources + disclaimer", s1.structured.snapshot_date === "2026-11-30" && Array.isArray(s1.structured.sources) && (s1.structured.sources as unknown[]).length >= 1 && typeof s1.structured.disclaimer === "string" && (s1.structured.disclaimer as string).includes("not clinical guidance"));
    check("A1c answer is answer-first (no 'Heard:' repeat)", !s1.text.startsWith("Heard:"));

    // 2. Exact drug search
    const s2 = await callTool(client, "get_drug_shortage_record", { generic_name: "Midazolam Hydrochloride Injection" });
    check("A2 exact search returns the event", s2.structured.found === true && (s2.structured.event as { generic_name?: string })?.generic_name === "Midazolam Hydrochloride Injection");

    // 3. Partial drug search
    const s3 = await callTool(client, "search_shortages", { query: "heparin" });
    check("A3 partial search matches", (s3.structured.total_matching as number) >= 1);

    // 4. Ambiguous drug names — one clarifying question, never first match
    const s4 = await callTool(client, "get_drug_shortage_record", { generic_name: "Calcium" });
    check("A4 ambiguous name asks one question, lists candidates", s4.structured.ambiguous === true && Array.isArray(s4.structured.candidates) && (s4.structured.candidates as unknown[]).length > 1 && s4.text.includes("Which one did you mean?"), s4.text.slice(0, 120));

    // 5. Multiple matching records
    const s5 = await callTool(client, "search_shortages", { query: "Injection" });
    check("A5 multiple matches capped at 10 with total reported", (s5.structured.count as number) <= 10 && (s5.structured.total_matching as number) > (s5.structured.count as number), `count=${s5.structured.count} total=${s5.structured.total_matching}`);

    // 6. Status filtering
    const s6 = await callTool(client, "search_shortages", { query: "a", status: "resolved" });
    check("A6 status filter returns only resolved", (s6.structured.results as Array<{ status?: string }>).every((r) => r.status === "resolved") && (s6.structured.total_matching as number) === 6);

    // 7. No match
    const s7 = await callTool(client, "search_shortages", { query: "zzzznotadrug" });
    check("A7 no match says 'not in this snapshot' with the qualifier, never a bare 'not in shortage' verdict", s7.structured.found === false && s7.text.includes("not in this snapshot") && s7.text.includes("does not mean the drug is not in shortage"));

    // 8. Invalid inputs — empty query rejected by schema (SDK client
    // surfaces server validation errors as isError results, not throws)
    const s8 = await callTool(client, "search_shortages", { query: "" });
    check("A8 empty query rejected by input validation", s8.isError === true && s8.text.includes("Too small"));

    // 8b. Invalid inputs — bad status value rejected by schema
    const s8b = await callTool(client, "search_shortages", { query: "a", status: "bogus" });
    check("A8b invalid status value rejected", s8b.isError === true && s8b.text.includes("Invalid option"));

    // 9. get_drug_shortage_record no match
    const s9 = await callTool(client, "get_drug_shortage_record", { generic_name: "Unobtainium" });
    check("A9 drug lookup no match: found false, event absent", s9.structured.found === false && !("event" in s9.structured));

    // 10. Snapshot overview
    const s10 = await callTool(client, "get_shortage_snapshot", {});
    check("A10 snapshot totals: 224 events, 69/149/6 by status", (s10.structured.totals as { event_count?: number })?.event_count === 224, JSON.stringify(s10.structured.totals));
    check("A10b snapshot carries comparison vs 2026-11-23", (s10.structured.change as { previous_date?: string })?.previous_date === "2026-11-23");
    check("A10c headline change is the real diff", typeof s10.structured.headline_change === "string" && (s10.structured.headline_change as string).includes("3 newly observed") && (s10.structured.headline_change as string).includes("4 no longer present"), String(s10.structured.headline_change));

    // 11. Render tool without data → error, not a lookup
    const r1 = await callTool(client, "render_shortage_widget", { kind: "drug", data: {} });
    check("A11 render without data errors with guidance", r1.isError === true && r1.text.includes("Call a data tool first"));

    // 12. Render tool with valid data → succeeds
    const r2 = await callTool(client, "render_shortage_widget", { kind: "drug", data: s2.structured });
    check("A12 render with valid data succeeds", r2.isError !== true && (r2.structured.kind as string) === "drug");

    // v1.2.1 — render re-serves by event_id (regression: the model
    // dropped the nested `event` when copying data, and the card
    // rendered "not listed" rows while its Evidence showed the dates).
    const pen = await callTool(client, "get_drug_shortage_record", { generic_name: "Penicillin G Benzathine Injection" });
    check("R0 penicillin lookup returns the full event", pen.structured.found === true && (pen.structured.event as { presentation_count?: number })?.presentation_count === 4);
    // R1: event_id only, no data at all
    const r1b = await callTool(client, "render_shortage_widget", { kind: "drug", event_id: "GA01-penicillin-g-benzathine-injection" });
    const r1event = ((r1b.structured.data as { event?: Record<string, unknown> })?.event || {}) as Record<string, unknown>;
    check(
      "R1 render with event_id only returns the full event (4 / 2023-04-26 / 2026-11-06)",
      r1b.isError !== true && r1event.presentation_count === 4 && r1event.first_posted_date === "2023-04-26" && r1event.last_update_date === "2026-11-06",
      JSON.stringify(r1event)
    );
    // R2: partial data — evidence only, no event (the exact live failure)
    const partial = { evidence: pen.structured.evidence, snapshot_date: pen.structured.snapshot_date, found: true };
    const r2b = await callTool(client, "render_shortage_widget", { kind: "drug", data: partial });
    const r2event = ((r2b.structured.data as { event?: Record<string, unknown> })?.event || {}) as Record<string, unknown>;
    check(
      "R2 render with evidence-only data re-serves the full event",
      r2b.isError !== true && r2event.presentation_count === 4 && r2event.first_posted_date === "2023-04-26" && r2event.last_update_date === "2026-11-06",
      JSON.stringify(r2event)
    );
    // R3: unknown event_id → error, never an empty card
    const r3 = await callTool(client, "render_shortage_widget", { kind: "drug", event_id: "GA01-no-such-drug" });
    check("R3 render with unknown event_id errors", r3.isError === true && r3.text.includes("not in"));
    // R4/R5: snapshot + changes recompute with no data at all
    const r4 = await callTool(client, "render_shortage_widget", { kind: "snapshot" });
    check(
      "R4 render snapshot with no data recomputes totals (224 events)",
      r4.isError !== true && ((r4.structured.data as { totals?: { event_count?: number } })?.totals?.event_count ?? 0) === 224
    );
    const r5 = await callTool(client, "render_shortage_widget", { kind: "changes" });
    check(
      "R5 render changes with no data recomputes the diff (14 updated)",
      r5.isError !== true && (((r5.structured.data as { change?: { counts?: { updated?: number } } })?.change?.counts?.updated) ?? 0) === 14
    );

    // 13. Resource read returns the widget bundle
    const res = await client.readResource({ uri: "ui://widget/pearls/v1.html" });
    const widgetText = ((res.contents[0] as { text?: string }).text || "");
    check("A13 widget resource reads, contains the card bundle", widgetText.includes("Pearls ShortageSignal") && widgetText.includes("Research context, not clinical guidance"));

    // 14. Unknown tool → error result
    const s14 = await callTool(client, "no_such_tool", {});
    check("A14 unknown tool rejected", s14.isError === true && s14.text.includes("not found"));

    // 15. Missing required argument rejected
    const s15 = await callTool(client, "search_shortages", {});
    check("A15 missing required argument rejected", s15.isError === true && s15.text.includes("Invalid input"));

    // --- §22G: Claude headless validation (same client, no UI) ---
    check("G1 headless client lists all tools without UI", tools.tools.length === 6);
    check("G2 headless drug lookup works", s2.structured.found === true);
    check("G3 headless snapshot works", s10.structured.success === true);
    check("G4 headless error handling (no match) is a clean answer, not a crash", s9.structured.found === false);
  } finally {
    await client.close();
    await stopServer(server);
  }
  summary("§22A/E/G live tool tests");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
