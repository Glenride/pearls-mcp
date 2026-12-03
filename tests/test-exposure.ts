/**
 * Pearls Evolution Phase 0 — exposure check tests.
 *
 * Runs against the REAL 2026-11-30 snapshot committed as a fixture
 * (tests/fixtures/snapshots/2026-11-30: weekly_snapshot.json,
 * shortage_events.json, presentation_status.json, provenance.json —
 * the same files the server loads in production). Synthetic product
 * lists are built from real presentation records so every level of
 * the five-level matching hierarchy is exercised against real data.
 *
 * Run: npx tsx tests/test-exposure.ts
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { callTool, check, createClient, PLUGIN_ROOT, startServer, stopServer, summary } from "./helpers.js";

const PORT = 8797;
const FIXTURE_DIR = join(PLUGIN_ROOT, "tests", "fixtures", "snapshots");

interface Pres {
  event_id: string;
  generic_name: string;
  dosage_form: string | null;
  status: string;
  company_name?: string;
  presentation?: string;
  package_ndc?: string;
}

const presentations: Pres[] = JSON.parse(
  readFileSync(join(FIXTURE_DIR, "2026-11-30", "presentation_status.json"), "utf8")
);

const STRENGTH_RE =
  /\d+(?:\.\d+)?\s*(?:mcg|µg|ug|mg|g|ml|%|units?|iu)\b(?:\s*\/\s*(?:\d+(?:\.\d+)?\s*)?(?:ml|mg|g))?/i;

function strengthText(p: Pres): string | null {
  const m = STRENGTH_RE.exec(p.presentation || "");
  return m ? m[0] : null;
}

type Finding = {
  product: { name: string };
  review_status: string;
  match_level: number | null;
  matching_method: string | null;
  matched_record: { generic_name: string; package_ndc: string | null; source_id: string; source_url: string | null; retrieval_date: string | null } | null;
  note: string;
  snapshot_date: string;
};

async function main() {
  console.log("== Pearls Evolution exposure tests ==");
  check("X0 fixture has real presentation records", presentations.length > 1000, String(presentations.length));

  // --- Picks from the real fixture ---
  const pL1 = presentations.find((p) => p.package_ndc && p.company_name)!;
  const pL2 = presentations.find(
    (p) => p.dosage_form && strengthText(p) && p.generic_name === "Arsenic Trioxide"
  ) || presentations.find((p) => p.dosage_form && strengthText(p))!;
  const genericNames = new Set(presentations.map((p) => p.generic_name.toLowerCase()));
  const presNameParts = new Set(
    presentations.map((p) => (p.presentation || "").split(",")[0].trim().toLowerCase())
  );
  const pL4 = presentations.find((p) => {
    if (!p.dosage_form || !strengthText(p)) return false;
    const tokens = p.generic_name.toLowerCase().split(/\s+/);
    if (tokens.length < 2) return false;
    const first = tokens[0];
    return !genericNames.has(first) && !presNameParts.has(first);
  })!;
  const l4ProductName = pL4.generic_name.split(/\s+/)[0];

  const server = await startServer(PORT, { PEARLS_SNAPSHOTS_DIR: FIXTURE_DIR });
  const client = await createClient(PORT);
  try {
    // --- Discovery ---
    const tools = await client.listTools();
    const names = tools.tools.map((t) => t.name).sort();
    check(
      "X1 six tools advertised incl. the two Evolution tools",
      names.join(",") ===
        "assess_product_exposure,generate_exposure_report,get_drug_shortage_record,get_shortage_snapshot,render_shortage_widget,search_shortages",
      names.join(",")
    );

    // --- Existing tool sanity on the fixture ---
    const search = await callTool(client, "search_shortages", { query: "rivaroxaban" });
    check(
      "X2 existing search_shortages works on fixture (2026-11-30)",
      search.structured.found === true && search.structured.snapshot_date === "2026-11-30"
    );

    // --- One batch exercising every level ---
    const products = [
      // L1 exact NDC (+ agreeing manufacturer)
      { name: pL1.generic_name, ndc: pL1.package_ndc, manufacturer: pL1.company_name, inventory_quantity: 120, open_purchase_orders: 2 },
      // L1 identifier conflict: manufacturer disagrees
      { name: pL1.generic_name, ndc: pL1.package_ndc, manufacturer: "Acme Generics" },
      // L1 identifier conflict: NDC points to a different drug name
      { name: "Unrelated Compound Xyz", ndc: pL1.package_ndc },
      // L2 exact product + presentation
      { name: pL2.generic_name, strength: strengthText(pL2), dosage_form: pL2.dosage_form },
      // L3 manufacturer + product (no strength/form/NDC)
      { name: pL1.generic_name, manufacturer: pL1.company_name },
      // L4 ingredient + strength + form
      { name: l4ProductName, strength: strengthText(pL4), dosage_form: pL4.dosage_form },
      // L5 possible match: real drug, wrong strength
      { name: pL2.generic_name, strength: "9999 mg", dosage_form: pL2.dosage_form },
      // No match
      { name: "Zzznotadrug Compound" },
    ];
    const assess = await callTool(client, "assess_product_exposure", { products });
    const findings = (assess.structured.findings || []) as Finding[];
    check("X3 assess returns one finding per product", findings.length === products.length, String(findings.length));
    check("X4 assess snapshot is the fixture snapshot", assess.structured.snapshot_date === "2026-11-30");

    const byName = (n: string, i = 0) => findings.filter((f) => f.product.name === n)[i];

    const f1 = findings[0];
    check("X5 L1 exact NDC → level 1 potential_match", f1.match_level === 1 && f1.review_status === "potential_match", JSON.stringify(f1));
    check(
      "X5b L1 finding carries record, source, retrieval date, snapshot",
      !!f1.matched_record &&
        f1.matched_record.package_ndc === pL1.package_ndc &&
        f1.matched_record.source_id === "openfda_shortages" &&
        f1.matched_record.retrieval_date === "2026-11-30" &&
        f1.snapshot_date === "2026-11-30"
    );

    const f2 = findings[1];
    check("X6 L1 manufacturer disagreement → identifier_conflict", f2.review_status === "identifier_conflict" && f2.match_level === 1, JSON.stringify(f2));

    const f3 = findings[2];
    check("X7 L1 name disagreement → identifier_conflict", f3.review_status === "identifier_conflict", JSON.stringify(f3));

    const f4 = findings[3];
    check("X8 L2 exact product+presentation → level 2 potential_match", f4.match_level === 2 && f4.review_status === "potential_match", JSON.stringify(f4));

    const f5 = findings[4];
    check("X9 L3 manufacturer+product → level 3 potential_match", f5.match_level === 3 && f5.review_status === "potential_match", JSON.stringify(f5));

    const f6 = findings[5];
    check("X10 L4 ingredient+strength+form → level 4 potential_match", f6.match_level === 4 && f6.review_status === "potential_match", JSON.stringify(f6));

    const f7 = findings[6];
    check("X11 L5 partial match → level 5 review_required", f7.match_level === 5 && f7.review_status === "review_required", JSON.stringify(f7));

    const f8 = findings[7];
    check(
      "X12 no match → no_match_identified with explicit no-availability statement",
      f8.review_status === "no_match_identified" &&
        f8.match_level === null &&
        f8.note.includes("does not establish product availability or absence of supply risk"),
      JSON.stringify(f8)
    );

    const counts = assess.structured.counts as Record<string, number>;
    check(
      "X13 counts: 4 potential, 1 review, 2 conflicts, 1 no-match",
      counts.potential_match === 4 && counts.review_required === 1 && counts.identifier_conflict === 2 && counts.no_match_identified === 1,
      JSON.stringify(counts)
    );
    const bySource = assess.structured.by_source as Record<string, { potential_match: number }>;
    check(
      "X14 by_source keeps openFDA separate (no ASHP record-grain matches)",
      !!bySource.openfda_shortages && !bySource.ashp_live,
      JSON.stringify(bySource)
    );
    const limitations = (assess.structured.limitations || []) as string[];
    check(
      "X15 ASHP record-grain limitation disclosed",
      limitations.some((l) => l.includes("ASHP") && l.includes("no record-level data")),
      limitations.join(" | ")
    );
    check(
      "X16 assess text carries the boundary, no purchasing advice",
      assess.text.includes("does not predict shortages") &&
        assess.text.includes("does not recommend purchasing") &&
        !/you should (order|buy|purchase)/i.test(assess.text)
    );
    check(
      "X17 assess carries an Evidence Record",
      !!(assess.structured.evidence as { claim?: string } | null)?.claim?.includes("assessed against the 2026-11-30 snapshot")
    );

    // --- CSV input path ---
    const csv = [
      "Product Name,NDC,Manufacturer,Strength,Dosage Form,Inventory Quantity,Open Purchase Orders",
      `${pL1.generic_name},${pL1.package_ndc},"${pL1.company_name}, Inc.",,,120,2`,
      ",99999-999-99,No Name Co,,,,",
      "Zzznotadrug Compound,,,,,,",
    ].join("\n");
    const csvAssess = await callTool(client, "assess_product_exposure", { csv });
    const csvFindings = (csvAssess.structured.findings || []) as Finding[];
    check(
      "X18 CSV: quoted-comma manufacturer parses, L1 match holds",
      csvFindings.length === 2 && csvFindings[0].match_level === 1 && csvFindings[0].review_status === "potential_match",
      JSON.stringify(csvFindings)
    );
    const csvLimitations = (csvAssess.structured.limitations || []) as string[];
    check(
      "X19 CSV: nameless row skipped and reported, not silently dropped",
      csvLimitations.some((l) => l.includes("missing product name")),
      csvLimitations.join(" | ")
    );

    // --- Report tool ---
    const report = await callTool(client, "generate_exposure_report", {
      findings: assess.structured.findings,
      organization: "Test Health System",
    });
    const rc = report.structured.counts as Record<string, number>;
    check(
      "X20 report counts match the assessment",
      rc.potential_match === 4 && rc.require_investigation === 1 && rc.identifier_conflict === 2 && rc.no_match_identified === 1,
      JSON.stringify(rc)
    );
    check(
      "X21 report header: title + snapshot date + boundary",
      report.text.startsWith("Pearls Evolution Exposure Report") &&
        report.text.includes("Snapshot: 2026-11-30") &&
        report.text.includes("does not predict shortages") &&
        report.text.includes("does not recommend purchasing")
    );
    check(
      "X22 report findings carry evidence links (source_url)",
      (report.structured.findings as Finding[]).some((f) => !!f.matched_record?.source_url)
    );

    // --- Error paths ---
    const noInput = await callTool(client, "assess_product_exposure", {});
    check("X23 assess with no input → isError", noInput.isError === true);
    const badFindings = await callTool(client, "generate_exposure_report", { findings: [{ nope: true }] });
    check("X24 report with malformed findings → isError", badFindings.isError === true);

    // --- Samples for eyeballing (one per level + conflict + no-match) ---
    console.log("\n--- sample findings ---");
    for (const [label, f] of [
      ["L1", f1], ["L2", f4], ["L3", f5], ["L4", f6], ["L5", f7], ["CONFLICT", f2], ["NO-MATCH", f8],
    ] as Array<[string, Finding]>) {
      console.log(`SAMPLE ${label}: ${JSON.stringify(f)}`);
    }
    void byName;
  } finally {
    await client.close();
    await stopServer(server);
  }
  summary("Pearls Evolution exposure tests");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
