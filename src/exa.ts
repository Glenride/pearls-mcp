/**
 * Exa Decisions client — fuzzy-match proposer for the Exposure Check.
 *
 * Pearls posture (locked): Exa proposes, the record attests. This
 * module asks Exa Decisions which snapshot generic name (if any) a
 * supplied product name most likely refers to, with a confidence
 * score. The answer is advisory input for the human reviewer of a
 * Level 5 / no-match finding. It never changes a review status and
 * never becomes a source of shortage facts — FDA and ASHP stay the
 * record.
 *
 * API shape (exa.ai/docs/search/decisions, verified 2026-12-03):
 * POST /search with `decisions.questions.<name>` of type "choice"
 * returns `decisions.answers.<name>` with `choice`, `probabilities`,
 * and `confidence` (0–1). A question that cannot be answered returns
 * `{ "type": "refusal" }`. Route on a threshold; everything below it
 * is unsettled.
 *
 * The key comes from EXA_API_KEY in the environment. It is never
 * logged and never appears in any output. Without the key this
 * module is disabled and the assessment runs exactly as before.
 */

export const EXA_CONFIDENCE_THRESHOLD = 0.9;
export const EXA_NONE_OPTION = "none_of_these";

const EXA_SEARCH_URL = "https://api.exa.ai/search";
const EXA_TIMEOUT_MS = 15000;
/** Exa choice questions accept 2–255 options; leave room for "none". */
const MAX_CANDIDATES = 254;

export interface ExaProposal {
  /** Snapshot generic name Exa picked, or null when it picked none. */
  proposed_generic_name: string | null;
  /** Model confidence 0–1, or null when Exa returned none. */
  confidence: number | null;
  /** True when confidence clears EXA_CONFIDENCE_THRESHOLD. */
  above_threshold: boolean;
  /** Human-readable advisory line for the finding. */
  note: string;
}

type FetchFn = typeof fetch;

export function exaEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return typeof env.EXA_API_KEY === "string" && env.EXA_API_KEY.trim().length > 0;
}

interface ChoiceAnswer {
  type?: string;
  choice?: string;
  confidence?: number;
  probabilities?: Record<string, number>;
}

/**
 * Ask Exa Decisions which candidate generic name a product name most
 * likely refers to. Returns null on refusal, error, timeout, or when
 * disabled — the caller proceeds without a proposal (fail-open).
 */
export async function proposeGenericMatch(
  productName: string,
  candidateGenericNames: string[],
  fetchFn: FetchFn = fetch,
  env: NodeJS.ProcessEnv = process.env
): Promise<ExaProposal | null> {
  const apiKey = (env.EXA_API_KEY || "").trim();
  if (!apiKey) return null;

  const candidates = [...new Set(candidateGenericNames.filter((c) => c && c.trim()))]
    .slice(0, MAX_CANDIDATES);
  if (candidates.length === 0) return null;

  const criteria: Record<string, string> = {};
  for (const c of candidates) {
    criteria[c] = `The supplied product name is this drug (generic name: ${c}), including brand-name, salt-form, or packaging variants of it.`;
  }
  criteria[EXA_NONE_OPTION] =
    "The supplied product name is a different drug from every listed generic name, or the evidence does not support any of them.";

  const body = {
    query: `${productName} drug generic name`,
    type: "auto",
    numResults: 5,
    contents: { highlights: true },
    decisions: {
      decisionPrompt:
        "Decide only which generic drug name the supplied product name refers to. " +
        "Brand names map to their generic (for example, Versed is midazolam). " +
        "Ignore shortage status entirely; this is name identity only.",
      questions: {
        match: {
          type: "choice",
          instructions: `Which generic drug name does "${productName}" refer to?`,
          criteria,
        },
      },
    },
  };

  let answer: ChoiceAnswer | undefined;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), EXA_TIMEOUT_MS);
    let res: Response;
    try {
      res = await fetchFn(EXA_SEARCH_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) return null;
    const data = (await res.json()) as {
      decisions?: { answers?: Record<string, ChoiceAnswer> };
    };
    answer = data.decisions?.answers?.match;
  } catch {
    return null;
  }

  if (!answer || answer.type === "refusal" || typeof answer.choice !== "string") {
    return null;
  }

  const confidence =
    typeof answer.confidence === "number" ? answer.confidence : null;
  const above = confidence !== null && confidence >= EXA_CONFIDENCE_THRESHOLD;
  const picked = answer.choice === EXA_NONE_OPTION ? null : answer.choice;

  const note = picked
    ? `Exa Decisions proposes this product is "${picked}" (confidence ${confidence !== null ? confidence.toFixed(2) : "not reported"}${above ? ", above" : ", below"} the ${EXA_CONFIDENCE_THRESHOLD} threshold). Advisory only — a human confirms identity against the snapshot record before any status changes.`
    : `Exa Decisions did not match this product to any generic name in the snapshot (confidence ${confidence !== null ? confidence.toFixed(2) : "not reported"}). Advisory only.`;

  return {
    proposed_generic_name: picked,
    confidence,
    above_threshold: above,
    note,
  };
}
