/**
 * §22 — Evidence Record tests (v1.1, ATTESTATION.md).
 *
 * Every tool result carries a complete Evidence Record in
 * structuredContent.evidence, every text answer carries the
 * attestation line, and no claim is made without its evidence —
 * including not-found (evidence of the search performed) and
 * ambiguous (evidence lists the candidates matched). The error path
 * (no snapshot read) carries evidence: null, never a fabricated
 * record.
 *
 * Run: npx tsx tests/test-evidence.ts
 */
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { callTool, check, createClient, startServer, stopServer, summary } from "./helpers.js";

const PORT = 8796;

type Rec = Record<string, unknown>;

function ev(s: Rec): Rec {
  return (s.evidence || {}) as Rec;
}

function isCompleteEvidence(e: Rec): boolean {
  const rec = (e.source_record || {}) as Rec;
  const date = (e.source_date || {}) as Rec;
  const cap = (e.captured || {}) as Rec;
  const ver = (e.verification || {}) as Rec;
  return (
    typeof e.claim === "string" && (e.claim as string).length > 0 &&
    typeof e.source === "string" && (e.source as string).length > 0 &&
    typeof rec.source_id === "string" &&
    Array.isArray(rec.source_urls) &&
    typeof date.last_updated === "string" &&
    typeof cap.snapshot_date === "string" &&
    typeof cap.snapshot_dir === "string" &&
    typeof cap.verified_at === "string" &&
    Array.isArray(ver.checked) && (ver.checked as unknown[]).length > 0 &&
    Array.isArray(ver.not_verified) && (ver.not_verified as unknown[]).length > 0 &&
    Array.isArray(e.limitations)
  );
}

function isIsoTs(v: unknown): boolean {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(v) && !Number.isNaN(Date.parse(v));
}

async function main() {
  console.log("== §22 evidence tests (v1.1) ==");
  const server = await startServer(PORT);
  const client = await createClient(PORT);
  try {
    // --- V1: one drug — complete evidence + attestation line ---
    const drug = await callTool(client, "get_drug_shortage_record", {
      generic_name: "Midazolam Hydrochloride Injection",
    });
    const d = ev(drug.structured);
    check("V1 drug evidence is complete (all 7 fields)", isCompleteEvidence(d), JSON.stringify(d));
    check(
      "V1b drug evidence names the record + source URL",
      (d.source_record as Rec)?.event_id === "GA01-midazolam-hydrochloride-injection" &&
        typeof (d.source_record as Rec)?.source_url === "string" &&
        ((d.source_record as Rec).source_url as string).startsWith("https://"),
      JSON.stringify(d.source_record)
    );
    check(
      "V1c drug evidence dates: source reported 2020, verified today",
      (d.source_date as Rec)?.first_reported === "2020-04-02" &&
        isIsoTs((d.captured as Rec)?.verified_at),
      JSON.stringify({ source_date: d.source_date, captured: d.captured })
    );
    check(
      "V1d drug text carries the attestation line + source link",
      drug.text.includes("Attested: On ") &&
        drug.text.includes("Pearls retrieved and validated") &&
        drug.text.includes("GA01-midazolam-hydrochloride-injection") &&
        drug.text.includes("https://api.fda.gov/drug/shortages.json"),
      drug.text.slice(0, 400)
    );
    check(
      "V1e drug evidence never claims absolute truth",
      !drug.text.includes("unavailable everywhere") && !drug.text.includes("definitely not in shortage"),
      drug.text.slice(0, 200)
    );

    // --- V2: search — evidence, claim is the match count ---
    const search = await callTool(client, "search_shortages", { query: "heparin" });
    const s = ev(search.structured);
    check("V2 search evidence is complete", isCompleteEvidence(s), JSON.stringify(s));
    check(
      "V2b search claim is the match count, attestation in text",
      typeof s.claim === "string" &&
        (s.claim as string).includes("match") &&
        search.text.includes("Attested: On ") &&
        search.text.includes("Pearls retrieved and validated"),
      String(s.claim)
    );

    // --- V3: search not-found — evidence of the SEARCH, not absence ---
    const noMatch = await callTool(client, "search_shortages", { query: "zzzznotadrug" });
    const nm = ev(noMatch.structured);
    check("V3 not-found evidence is complete", isCompleteEvidence(nm), JSON.stringify(nm));
    check(
      "V3b not-found claim is the search performed; record id null",
      typeof nm.claim === "string" &&
        (nm.claim as string).startsWith("No record matching") &&
        (nm.source_record as Rec)?.event_id === null,
      String(nm.claim)
    );
    check(
      "V3c not-found attestation says what it attests to",
      noMatch.text.includes("This attests to the search performed, not to the absence of a shortage."),
      noMatch.text.slice(0, 300)
    );

    // --- V4: drug not-found ---
    const missing = await callTool(client, "get_drug_shortage_record", { generic_name: "Unobtainium" });
    const m = ev(missing.structured);
    check("V4 drug not-found evidence is complete", isCompleteEvidence(m), JSON.stringify(m));
    check(
      "V4b drug not-found text attests the search, never absence",
      missing.text.includes("Attested: On ") &&
        missing.text.includes("This attests to the search performed") &&
        missing.text.includes("does not mean the drug is not in shortage"),
      missing.text.slice(0, 300)
    );

    // --- V5: ambiguous — evidence lists the candidates matched ---
    const ambig = await callTool(client, "get_drug_shortage_record", { generic_name: "Calcium" });
    const a = ev(ambig.structured);
    check("V5 ambiguous evidence is complete", isCompleteEvidence(a), JSON.stringify(a));
    check(
      "V5b ambiguous claim says no record was selected",
      typeof a.claim === "string" && (a.claim as string).includes("no single record was selected"),
      String(a.claim)
    );
    check(
      "V5c ambiguous text carries the attestation line",
      ambig.text.includes("Attested: On ") && ambig.text.includes("Pearls retrieved and validated"),
      ambig.text.slice(0, 300)
    );

    // --- V6: snapshot — evidence + verified_at is a fresh ISO timestamp ---
    const snap = await callTool(client, "get_shortage_snapshot", {});
    const sn = ev(snap.structured);
    check("V6 snapshot evidence is complete", isCompleteEvidence(sn), JSON.stringify(sn));
    check(
      "V6b snapshot verified_at is a valid ISO timestamp from today (UTC)",
      isIsoTs((sn.captured as Rec)?.verified_at) &&
        ((sn.captured as Rec).verified_at as string).slice(0, 10) === new Date().toISOString().slice(0, 10),
      String((sn.captured as Rec)?.verified_at)
    );
    check(
      "V6c snapshot text carries the attestation line",
      snap.text.includes("Attested: On ") && snap.text.includes("Pearls retrieved and validated"),
      snap.text.slice(0, 300)
    );

    // --- V7: render tool passes the evidence through ---
    const render = await callTool(client, "render_shortage_widget", { kind: "drug", data: drug.structured });
    const rData = (render.structured.data || {}) as Rec;
    check(
      "V7 render passes the data tool's evidence through",
      isCompleteEvidence(ev(rData)),
      JSON.stringify(rData.evidence)
    );
    check(
      "V7b render text carries the attestation line",
      render.text.includes("Attested: On ") && render.text.includes("Pearls retrieved and validated"),
      render.text.slice(0, 300)
    );

    // --- V8: server instructions carry the attestation rule ---
    const rawInit = await fetch(`http://localhost:${PORT}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 98,
        method: "initialize",
        params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "pearls-tests", version: "1.1.0" } },
      }),
    });
    const rawText = await rawInit.text();
    const initJson = JSON.parse(rawText.split(/^data: /m)[1].split("\n")[0]);
    const instructions = (initJson.result?.instructions || "") as string;
    check(
      "V8 server instructions lead with the identity + evidence + not-medical-advice rules",
      instructions.startsWith("Pearls ShortageSignal is a drug shortage intelligence application") &&
        instructions.includes("Every factual answer must include its snapshot date, source information, and Pearls Evidence Record") &&
        instructions.includes("what Pearls retrieved and validated, what it did not verify") &&
        instructions.includes("It does not provide medical advice, treatment recommendations, medication substitutions, or confirmation of local inventory"),
      instructions.slice(0, 200)
    );

    // --- V10: no double periods in any attestation line (regression:
    // --- an empty source-record segment once produced "snapshot..") ---
    const attestedLines = [drug.text, search.text, snap.text, missing.text, ambig.text]
      .flatMap((t) => t.split("\n"))
      .filter((l) => l.startsWith("Attested:"));
    check(
      "V10 attestation lines have no '..' (record-reference segment is conditional)",
      attestedLines.length === 5 && attestedLines.every((l) => !l.includes("..")),
      JSON.stringify(attestedLines)
    );
  } finally {
    await client.close();
    await stopServer(server);
  }

  // --- V9: error path — no snapshot read, evidence is null (never fabricated) ---
  const TMP = "/tmp/pearls-test-evidence-empty";
  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(TMP, { recursive: true });
  const server2 = await startServer(PORT, { PEARLS_SNAPSHOTS_DIR: TMP });
  const client2 = await createClient(PORT);
  try {
    const r = await callTool(client2, "search_shortages", { query: "a" });
    check(
      "V9 snapshot unavailable → isError, evidence null (never fabricated)",
      r.isError === true && (r.structured as Rec).evidence === null,
      JSON.stringify(r.structured)
    );
  } finally {
    await client2.close();
    await stopServer(server2);
    rmSync(TMP, { recursive: true, force: true });
  }

  summary("§22 evidence tests (v1.1)");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
