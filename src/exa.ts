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
/**
 * Exa caps one question's name + instructions + criteria at 5,000
 * characters (verified live 2026-12-03: a 224-option question
 * returns HTTP 400). Candidates are pre-filtered to a small set
 * before the Decisions call; 20 short criteria fit comfortably.
 */
const MAX_CANDIDATES = 20;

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

function tokenSet(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .split(" ")
      .filter((t) => t.length >= 3)
  );
}

/**
 * Rank candidate generics by token overlap with the evidence tokens
 * (product name + search highlights), strongest first, capped so the
 * Decisions question fits Exa's 5,000-character limit.
 */
export function shortlistCandidates(
  allGenericNames: string[],
  evidenceTokens: Set<string>
): string[] {
  const scored: Array<{ name: string; score: number }> = [];
  for (const name of new Set(allGenericNames.filter((c) => c && c.trim()))) {
    const tokens = tokenSet(name);
    let score = 0;
    for (const t of tokens) if (evidenceTokens.has(t)) score++;
    if (score > 0) scored.push({ name, score });
  }
  scored.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return scored.slice(0, MAX_CANDIDATES).map((s) => s.name);
}

async function exaPost(
  apiKey: string,
  body: unknown,
  fetchFn: FetchFn
): Promise<Record<string, unknown> | null> {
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
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Ask Exa Decisions which snapshot generic name a product name most
 * likely refers to. Two steps: a plain search gathers evidence
 * tokens (this is what lets a brand name like "Versed" reach its
 * generic), the snapshot generics are shortlisted by token overlap,
 * then a Decisions choice question picks among the shortlist.
 * Returns null on refusal, error, timeout, or when disabled — the
 * caller proceeds without a proposal (fail-open).
 */
export async function proposeGenericMatch(
  productName: string,
  allGenericNames: string[],
  fetchFn: FetchFn = fetch,
  env: NodeJS.ProcessEnv = process.env
): Promise<ExaProposal | null> {
  const apiKey = (env.EXA_API_KEY || "").trim();
  if (!apiKey) return null;

  const searchData = await exaPost(
    apiKey,
    {
      query: `${productName} drug generic name`,
      type: "auto",
      numResults: 5,
      contents: { highlights: true },
    },
    fetchFn
  );
  if (!searchData) return null;

  const evidenceTokens = tokenSet(productName);
  const results = (searchData.results as Array<{ highlights?: string[] }>) || [];
  for (const r of results) {
    for (const h of r.highlights || []) {
      for (const t of tokenSet(h)) evidenceTokens.add(t);
    }
  }

  const candidates = shortlistCandidates(allGenericNames, evidenceTokens);
  if (candidates.length === 0) return null;

  const criteria: Record<string, string> = {};
  for (const c of candidates) {
    criteria[c] = `The product is this drug: ${c} (including brand-name variants).`;
  }
  criteria[EXA_NONE_OPTION] =
    "The product is a different drug from every listed generic name.";

  const data = await exaPost(
    apiKey,
    {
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
    },
    fetchFn
  );
  if (!data) return null;
  const answer = (data.decisions as { answers?: Record<string, ChoiceAnswer> } | undefined)
    ?.answers?.match;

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
