/**
 * Pearls | ShortageSignal — shared constants.
 *
 * Brand: Pearls. Product: ShortageSignal. Category: Drug Shortage
 * Intelligence (searches, monitors, and analyzes reported
 * medication shortages from a weekly dataset).
 * Tagline: "Know what is reported. Know where it came from. Know when
 * it was verified." Voice: professional, calm, analytical,
 * evidence-oriented. No personas. No alarmism — a shortage record is
 * not evidence of an emergency or of local inability to obtain a
 * medication.
 *
 * Evidence-First (ATTESTATION.md): the AI is the interface, the
 * evidence is the product. Pearls never presents a claim without its
 * provenance and evidence, and attests only to what it retrieved,
 * recorded, and validated — never to absolute real-world truth.
 */

export const PRODUCT_NAME = "Pearls ShortageSignal";
export const TAGLINE = "Know what is reported. Know where it came from. Know when it was verified.";
export const DIGEST_URL = "https://pearls.glenride.com";

export const DISCLAIMER =
  "Research context, not clinical guidance. Figures are for research citation only; do not rely on them to make decisions regarding medical care.";

export const SOURCES_LINE =
  "Sources: FDA openFDA Drug Shortages API + ASHP Drug Shortages List.";

export const STATUS_VALUES = [
  "currently_in_shortage",
  "resolved",
  "to_be_discontinued",
] as const;
export type ShortageStatus = (typeof STATUS_VALUES)[number];

/** Plain-language rendering of the source status values. */
export const STATUS_LABELS: Record<ShortageStatus, string> = {
  currently_in_shortage: "currently in shortage",
  to_be_discontinued: "to be discontinued",
  resolved: "resolved",
};

export const DEFAULT_SNAPSHOTS_DIR =
  "/home/hatch/workspace/goals/glenride-weekly-drug-shortage-digest/files/snapshots";

/** Server instructions (plan §14). Key behaviors first — the first 512
 *  characters carry the core rules. */
export const SERVER_INSTRUCTIONS =
  "Pearls ShortageSignal is a drug shortage intelligence application. It searches and analyzes a weekly dataset of reported medication shortages compiled from public sources. " +
  "Use search_shortages to find medications by name. Use get_drug_shortage_record to retrieve the details of one identified drug shortage record. Use get_shortage_snapshot to retrieve weekly totals and compare successive snapshots. Use render_shortage_widget only when a visual card materially improves comprehension. " +
  "Activate Pearls for questions about reported drug shortages, medication shortage records, shortage status, weekly shortage statistics, and changes between snapshots. " +
  "Do not activate Pearls for general pharmacology, medication dosing, treatment recommendations, clinical decision-making, or local pharmacy inventory searches. " +
  "Every factual answer must include its snapshot date, source information, and Pearls Evidence Record. Explain what Pearls retrieved and validated, what it did not verify, and any relevant limitations. " +
  "A medication missing from the dataset is not necessarily free of shortage. Say 'not found in this snapshot.' " +
  "A record that disappears between snapshots is 'no longer present,' not necessarily resolved. Only report resolution when the source explicitly identifies the record as resolved. " +
  "Distinguish newly observed records from newly reported shortages. Never invent dates, status values, presentation counts, or historical changes. " +
  "Provide direct, concise answers. Ask one clarifying question when a medication or record cannot be identified confidently. " +
  "Pearls provides drug shortage data retrieval and analysis for research and informational purposes. It does not provide medical advice, treatment recommendations, medication substitutions, or confirmation of local inventory. " +
  "The tools return summary results and individual records, not the complete dataset.";
