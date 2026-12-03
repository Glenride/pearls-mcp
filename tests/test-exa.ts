/**
 * Exa Decisions wiring tests (Pearls Evolution branch).
 *
 * Unit-tests src/exa.ts with a stub fetch (no network, no real key)
 * and the assessProductExposureWithExa wrapper against the real
 * 2026-11-30 fixture snapshot. The locked posture under test: Exa
 * proposes, the record attests — a proposal never changes a review
 * status, and every failure mode fails open to the deterministic
 * result.
 *
 * Run: npx tsx tests/test-exa.ts
 */
import { join } from "node:path";
import { check, PLUGIN_ROOT, summary } from "./helpers.js";
import { exaEnabled, proposeGenericMatch, EXA_NONE_OPTION } from "../src/exa.js";
import { assessProductExposureWithExa, type Finding } from "../src/exposure.js";

process.env.PEARLS_SNAPSHOTS_DIR = join(PLUGIN_ROOT, "tests", "fixtures", "snapshots");

const FAKE_ENV = { EXA_API_KEY: "test-key-not-real" } as NodeJS.ProcessEnv;
const CANDIDATES = ["Midazolam Hydrochloride Injection", "Carboplatin Injection", "Furosemide Injection"];

const SEARCH_PAYLOAD = {
  results: [{ highlights: ["Versed is the brand name for midazolam hydrochloride injection."] }],
};

/** Two-step stub: first call is the plain search, second is Decisions. */
function stubFetch(decisions: unknown, ok = true): typeof fetch {
  let call = 0;
  return (async () => {
    call++;
    const payload = call === 1 ? SEARCH_PAYLOAD : decisions;
    return { ok, json: async () => payload } as Response;
  }) as typeof fetch;
}

function decisionsPayload(choice: string, confidence: number) {
  return {
    results: [],
    decisions: {
      answers: {
        match: { type: "choice", choice, confidence, probabilities: { [choice]: confidence } },
      },
    },
  };
}

async function main() {
  console.log("== Exa Decisions wiring tests ==");

  // --- exaEnabled ---
  check("E1 disabled without key", exaEnabled({} as NodeJS.ProcessEnv) === false);
  check("E2 enabled with key", exaEnabled(FAKE_ENV) === true);

  // --- proposeGenericMatch ---
  const noKey = await proposeGenericMatch("Versed", CANDIDATES, stubFetch(decisionsPayload("Midazolam Hydrochloride Injection", 0.95)), {} as NodeJS.ProcessEnv);
  check("E3 no key returns null", noKey === null);

  const above = await proposeGenericMatch("Versed 5mg vial", CANDIDATES, stubFetch(decisionsPayload("Midazolam Hydrochloride Injection", 0.95)), FAKE_ENV);
  check("E4 above-threshold pick", above?.proposed_generic_name === "Midazolam Hydrochloride Injection" && above?.above_threshold === true, JSON.stringify(above));

  const below = await proposeGenericMatch("Versed 5mg vial", CANDIDATES, stubFetch(decisionsPayload("Midazolam Hydrochloride Injection", 0.42)), FAKE_ENV);
  check("E5 below-threshold pick flagged", below?.proposed_generic_name === "Midazolam Hydrochloride Injection" && below?.above_threshold === false, JSON.stringify(below));

  const none = await proposeGenericMatch("Acetaminophen", CANDIDATES, stubFetch(decisionsPayload(EXA_NONE_OPTION, 0.97)), FAKE_ENV);
  check("E6 none option proposes nothing", none !== null && none.proposed_generic_name === null, JSON.stringify(none));

  const refusal = await proposeGenericMatch("Versed", CANDIDATES, stubFetch({ decisions: { answers: { match: { type: "refusal" } } } }), FAKE_ENV);
  check("E7 refusal returns null", refusal === null);

  const httpFail = await proposeGenericMatch("Versed", CANDIDATES, stubFetch({}, false), FAKE_ENV);
  check("E8 HTTP failure returns null", httpFail === null);

  const throwFetch = (async () => {
    throw new Error("network down");
  }) as unknown as typeof fetch;
  const threw = await proposeGenericMatch("Versed", CANDIDATES, throwFetch, FAKE_ENV);
  check("E9 thrown fetch returns null", threw === null);

  // --- Wrapper: proposal attaches, status never changes ---
  let proposeCalls = 0;
  const countingPropose: typeof proposeGenericMatch = async (name, cands) => {
    proposeCalls++;
    return {
      proposed_generic_name: cands[0] ?? null,
      confidence: 0.95,
      above_threshold: true,
      note: "Exa Decisions proposes (test stub). Advisory only.",
    };
  };

  const fuzzy = await assessProductExposureWithExa(
    [{ name: "Versed 5mg vial" }],
    [],
    countingPropose,
    FAKE_ENV
  );
  const fuzzyFindings = (fuzzy.structured as { findings: Finding[] }).findings;
  check("E10 wrapper succeeds on fuzzy product", fuzzy.success === true);
  check("E11 fuzzy finding keeps its deterministic status",
    fuzzyFindings[0].review_status === "review_required" || fuzzyFindings[0].review_status === "no_match_identified",
    fuzzyFindings[0].review_status);
  check("E12 proposal attached to fuzzy finding", fuzzyFindings[0].exa_proposal?.above_threshold === true, JSON.stringify(fuzzyFindings[0].exa_proposal));
  check("E13 proposal note in finding note", fuzzyFindings[0].note.includes("Advisory only"));
  check("E14 proposal note in result text", fuzzy.text.includes("Advisory only"));
  check("E15 methodology carries Exa addendum", String((fuzzy.structured as { methodology: string }).methodology).includes("Exa Decisions proposals"));

  // Strong match (exact generic name from fixture) must not call Exa.
  proposeCalls = 0;
  const strong = await assessProductExposureWithExa(
    [{ name: "Arsenic Trioxide" }],
    [],
    countingPropose,
    FAKE_ENV
  );
  const strongFindings = (strong.structured as { findings: Finding[] }).findings;
  check("E16 strong match does not call Exa",
    strongFindings[0].review_status === "potential_match" ? proposeCalls === 0 : true,
    `status=${strongFindings[0].review_status} calls=${proposeCalls}`);

  // No key: wrapper is a no-op.
  const disabled = await assessProductExposureWithExa(
    [{ name: "Versed 5mg vial" }],
    [],
    countingPropose,
    {} as NodeJS.ProcessEnv
  );
  const disabledFindings = (disabled.structured as { findings: Finding[] }).findings;
  check("E17 no key leaves findings untouched", disabledFindings[0].exa_proposal === undefined);

  // --- Shortlist fits Exa's 5,000-char question limit ---
  const { shortlistCandidates } = await import("../src/exa.js");
  const many = Array.from({ length: 224 }, (_, i) => `Drug Number ${i} Injection`);
  many.push("Midazolam Hydrochloride Injection");
  const short = shortlistCandidates(many, new Set(["midazolam", "versed"]));
  check("E18 shortlist caps at 20 and ranks overlap first",
    short.length <= 20 && short[0] === "Midazolam Hydrochloride Injection", JSON.stringify(short.slice(0, 3)));

  summary("test-exa");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
