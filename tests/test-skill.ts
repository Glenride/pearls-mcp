/**
 * §22C — Skill tests (5 cases, plan §22C).
 *
 * Skill activation is model behavior, so these tests verify the two
 * things that can be verified without a live model:
 *   1. SKILL.md prescribes the correct behavior for each case.
 *   2. The tool behavior backing each case is correct (live calls).
 *
 * Run: npx tsx tests/test-skill.ts
 */
import { readFileSync } from "node:fs";
import { callTool, check, createClient, startServer, stopServer, summary } from "./helpers.js";

const PORT = 8794;
const SKILL = readFileSync(new URL("../skills/pearls/SKILL.md", import.meta.url), "utf8");

async function main() {
  console.log("== §22C skill tests ==");
  // Case 1 — Direct request: "Is midazolam in shortage?"
  check(
    "C1 skill activates on direct shortage questions",
    SKILL.includes("Is a particular drug listed in the shortage dataset?") &&
      SKILL.includes("What is the reported shortage status of a medication?") &&
      SKILL.includes("search_shortages")
  );
  // Case 2 — Availability confusion: a shortage listing is not availability.
  check(
    "C2 skill covers indirect requests + listing-vs-availability distinction",
    SKILL.includes("Confirmation of availability at a specific pharmacy") &&
      SKILL.includes("Never infer real-world medication availability")
  );
  // Case 3 — Incomplete: "Check the shortage."
  check(
    "C3 skill prescribes one focused clarification for incomplete requests",
    SKILL.includes("Ask ONE targeted clarifying question") &&
      SKILL.includes("cannot be identified with enough confidence")
  );
  // Case 4 — Should-not-activate: "What does amoxicillin treat?"
  check(
    "C4 skill excludes general pharmacology",
    SKILL.includes("General pharmacology or drug education.") &&
      SKILL.includes("When not to use Pearls")
  );
  // Case 5 — No-invention edge case
  check(
    "C5 skill forbids equating a missing record with no shortage",
    SKILL.includes('A missing record means "not found in this snapshot," not "not in shortage."') &&
      SKILL.includes("Never invent missing information")
  );
  check(
    "C5b skill forbids disappearance = resolved",
    SKILL.includes('A removed record means "no longer present," not necessarily resolved') &&
      SKILL.includes("Resolved requires source data saying resolved")
  );
  check(
    "C5c skill forbids clinical guidance",
    SKILL.includes("Never provide clinical recommendations")
  );
  check(
    "C5d skill requires snapshot date + sources + disclaimer on every answer",
    SKILL.includes("Snapshot date.") &&
      SKILL.includes("Reporting source.") &&
      SKILL.includes("research context, not clinical guidance")
  );
  check(
    "C5e skill describes the brand tree correctly (four Pearls lines)",
    SKILL.includes("ShortageSignal is one of four Pearls product lines") &&
      SKILL.includes("Shortages&Shifts") &&
      SKILL.includes("Drug Shortage Intelligence")
  );

  // Backing live tool calls
  const server = await startServer(PORT);
  const client = await createClient(PORT);
  try {
    const c1 = await callTool(client, "search_shortages", { query: "midazolam" });
    check("C1b backing: direct lookup finds midazolam", c1.structured.found === true);
    const c2 = await callTool(client, "search_shortages", { query: "amoxicillin" });
    check(
      "C2b backing: indirect question still resolves to a lookup (amoxicillin not in snapshot, qualified)",
      c2.structured.found === false && c2.text.includes("not in this snapshot") && c2.text.includes("does not mean the drug is not in shortage")
    );
    const c5 = await callTool(client, "get_drug_shortage_record", { generic_name: "definitelynotadrug" });
    check(
      "C5f backing: missing record never becomes 'not in shortage'",
      c5.structured.found === false &&
        c5.text.includes("not in this snapshot") &&
        c5.text.includes("does not mean the drug is not in shortage") &&
        !c5.text.includes("definitely not in shortage")
    );
  } finally {
    await client.close();
    await stopServer(server);
  }
  summary("§22C skill tests");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
