/**
 * Pearls Evolution — Shortages Exposure Check (Phase 0, branch-only).
 *
 * Layer 3 of the Pearls evolution (proposal §4–§5): an organization
 * supplies a product list; Pearls matches each product against the
 * current weekly snapshot's presentation records through a five-level
 * hierarchy and returns evidence-linked findings for human review.
 *
 *   Level 1 — exact identifier match (NDC)
 *   Level 2 — exact product + presentation match (name + strength + form)
 *   Level 3 — manufacturer + product match
 *   Level 4 — ingredient + strength + dosage-form match
 *   Level 5 — possible match requiring human review
 *
 * The levels are NOT equivalent: a drug can be reported in one
 * presentation and not another, and the FDA and ASHP use different
 * shortage definitions — source counts are kept separate throughout.
 *
 * Boundary (proposal §4, standing Pearls posture): this identifies
 * potential exposure from documented information. It does not predict
 * shortages, does not determine whether an organization will run out
 * of a medication, and does not recommend purchasing. "No match
 * identified" attests to the search only — never to availability or
 * absence of supply risk.
 *
 * Data: presentation_status.json in the current snapshot dir
 * (package_ndc, company_name, presentation string). The drug-grain
 * events file carries none of those fields; without the presentation
 * file the assessment does not run (see ensurePresentations).
 */

import { compareLatest, type ChangeReport } from "./comparison.js";
import {
  ensurePresentations,
  ensureSnapshot,
  isStale,
  parentEventId,
  snapshotFooter,
  sourceList,
  type LoadedSnapshot,
  type PresentationRecord,
} from "./data.js";
import {
  attestationStatement,
  evidenceForExposure,
  type EvidenceRecord,
} from "./evidence.js";
import { DISCLAIMER, STATUS_LABELS, type ShortageStatus } from "./pearls.js";
import type { ToolResult } from "./shortages.js";
import { exaEnabled, proposeGenericMatch, type ExaProposal } from "./exa.js";

export const MAX_PRODUCTS = 500;
export const MAX_MATCHES_PER_FINDING = 10;
const MAX_TEXT_FINDINGS = 25;
const MAX_REPORT_TEXT_FINDINGS = 50;

export const EXPOSURE_BOUNDARY =
  "This report identifies potential exposure from documented information in the Pearls weekly snapshot. It does not predict shortages and does not recommend purchasing.";

export const NO_MATCH_STATEMENT =
  "No match identified: no corresponding record was found in the evaluated Pearls snapshot. This does not establish product availability or absence of supply risk.";

export const HIERARCHY_METHODOLOGY =
  "Matching hierarchy: (1) exact identifier match on NDC; (2) exact product and presentation match on name, strength, and dosage form; " +
  "(3) manufacturer and product match; (4) ingredient, strength, and dosage-form match; (5) possible match requiring human review. " +
  "Levels are not equivalent — a drug can be reported in one presentation and not another. " +
  "FDA and ASHP use different shortage definitions and reporting conventions; findings keep their source separate and counts are never merged across sources.";

// --- Types ---

export interface ProductInput {
  name: string;
  ndc?: string;
  manufacturer?: string;
  strength?: string;
  dosage_form?: string;
  inventory_quantity?: number;
  open_purchase_orders?: number;
}

export type ReviewStatus =
  | "potential_match"
  | "review_required"
  | "identifier_conflict"
  | "no_match_identified";

export interface MatchedRecord {
  /** Parent drug-grain event_id in shortage_events.json. */
  event_id: string;
  /** Presentation-grain id as it appears in presentation_status.json. */
  presentation_event_id: string;
  generic_name: string;
  presentation: string | null;
  package_ndc: string | null;
  company_name: string | null;
  dosage_form: string | null;
  status: string;
  first_posted_date: string | null;
  last_update_date: string | null;
  resolved_date: string | null;
  shortage_reason: string | null;
  source_id: string;
  source_name: string;
  source_url: string | null;
  /** Date Pearls retrieved this source's data for the snapshot. */
  retrieval_date: string | null;
  match_level: number;
  matching_method: string;
}

export interface Finding {
  product: ProductInput;
  review_status: ReviewStatus;
  /** Strongest level found (1–5), or null when nothing matched. */
  match_level: number | null;
  matching_method: string | null;
  matched_record: MatchedRecord | null;
  /** All records at the strongest level, capped. */
  matches: MatchedRecord[];
  matches_total: number;
  snapshot_id: string;
  snapshot_date: string;
  note: string;
  /**
   * Advisory Exa Decisions proposal for Level 5 / no-match findings
   * (present only when EXA_API_KEY is configured). Never changes
   * review_status — a human confirms identity against the record.
   */
  exa_proposal?: ExaProposal | null;
}

export interface ExposureCounts {
  products_reviewed: number;
  potential_match: number;
  review_required: number;
  identifier_conflict: number;
  no_match_identified: number;
}

const METHOD_LABELS: Record<number, string> = {
  1: "exact identifier match (NDC)",
  2: "exact product and presentation match (name + strength + dosage form)",
  3: "manufacturer and product match",
  4: "ingredient + strength + dosage-form match",
  5: "possible match requiring human review",
};

// --- Normalization ---

export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function textTokens(s: string): string[] {
  const t = normalizeText(s);
  return t ? t.split(" ") : [];
}

/** Words that describe form/packaging, not ingredient identity. */
const FORM_WORDS = new Set([
  "injection", "injectable", "tablet", "tablets", "capsule", "capsules",
  "solution", "suspension", "cream", "ointment", "spray", "drops", "drop",
  "patch", "suppository", "suppositories", "syrup", "powder", "liquid",
  "chewable", "extended", "release", "delayed", "for", "oral", "iv",
  "intravenous", "ophthalmic", "topical", "gel", "lotion", "elixir",
  "concentrate", "emulsion", "granules", "kit", "vial", "syringe",
]);

const UNIT_WORDS = new Set(["mg", "mcg", "g", "ml", "l", "units", "unit", "iu", "%"]);

/** Ingredient tokens of a product name: name tokens minus form words,
 *  unit words, and bare numbers. */
export function ingredientTokens(name: string): string[] {
  return textTokens(name).filter(
    (t) => !FORM_WORDS.has(t) && !UNIT_WORDS.has(t) && !/^\d+(\.\d+)?$/.test(t)
  );
}

/** Dosage-form comparison key: sorted form tokens ("Tablet, Chewable"
 *  and "Chewable Tablet" agree). */
export function formKey(form: string | null | undefined): string {
  if (!form) return "";
  return textTokens(form).sort().join(" ");
}

const COMPANY_SUFFIXES = new Set([
  "inc", "llc", "ltd", "corp", "corporation", "co", "company", "gmbh",
  "sa", "ag", "bv", "nv", "plc", "lp", "llp",
]);

export function normalizeCompany(name: string | null | undefined): string {
  if (!name) return "";
  return textTokens(name)
    .filter((t) => !COMPANY_SUFFIXES.has(t))
    .join(" ");
}

/**
 * Normalize an NDC to the 11-digit 5-4-2 form: labeler padded to 5,
 * product to 4, package to 2. Accepts dashed (5-3-2, 4-4-2, 5-4-1,
 * 5-4-2) or raw digit strings. Returns "" when unparseable.
 */
export function normalizeNdc(ndc: string | null | undefined): string {
  if (!ndc) return "";
  const raw = ndc.trim();
  if (!raw) return "";
  if (raw.includes("-")) {
    const parts = raw.split("-").map((p) => p.replace(/\D/g, ""));
    if (parts.length !== 3 || parts.some((p) => p.length === 0)) return "";
    const [labeler, product, pkg] = parts;
    if (labeler.length > 5 || product.length > 4 || pkg.length > 2) return "";
    return labeler.padStart(5, "0") + product.padStart(4, "0") + pkg.padStart(2, "0");
  }
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 11) return digits;
  if (digits.length === 10) {
    // Ambiguous 10-digit forms exist (4-4-2, 5-3-2, 5-4-1 without
    // dashes); without segment boundaries the padding is unknowable.
    return "";
  }
  return "";
}

export interface ParsedStrength {
  amount: number;
  unit: string;
  perAmount: number | null;
  perUnit: string | null;
}

const STRENGTH_RE =
  /(\d+(?:\.\d+)?)\s*(mcg|µg|ug|mg|g|ml|%|units?|iu)\b(?:\s*\/\s*(?:(\d+(?:\.\d+)?)\s*)?(ml|mg|g))?/i;

function normalizeUnit(u: string): string {
  const x = u.toLowerCase();
  if (x === "µg" || x === "ug") return "mcg";
  if (x === "unit") return "units";
  return x;
}

/** Parse the first strength token from a strength or presentation
 *  string ("155 mg", "1 mg/1 mL", "2g/100mL", "1.5%"). Null when no
 *  strength token is present — comparisons then cannot be claimed. */
export function parseStrength(text: string | null | undefined): ParsedStrength | null {
  if (!text) return null;
  const m = STRENGTH_RE.exec(text);
  if (!m) return null;
  return {
    amount: Number(m[1]),
    unit: normalizeUnit(m[2]),
    perAmount: m[4] ? (m[3] ? Number(m[3]) : 1) : null,
    perUnit: m[4] ? normalizeUnit(m[4]) : null,
  };
}

export function strengthsEqual(a: ParsedStrength | null, b: ParsedStrength | null): boolean {
  if (!a || !b) return false;
  return (
    a.amount === b.amount &&
    a.unit === b.unit &&
    a.perAmount === b.perAmount &&
    a.perUnit === b.perUnit
  );
}

/** Product-name part of a presentation string: text before the first
 *  comma ("Xarelto" from "Xarelto, For Suspension, 155 mg (NDC ...)"). */
export function presentationNamePart(presentation: string | null | undefined): string {
  if (!presentation) return "";
  const idx = presentation.indexOf(",");
  return (idx >= 0 ? presentation.slice(0, idx) : presentation).trim();
}

// --- CSV parsing ---

export interface CsvParseResult {
  products: ProductInput[];
  errors: string[];
}

const CSV_HEADER_ALIASES: Record<string, keyof ProductInput> = {
  productname: "name",
  product: "name",
  name: "name",
  drugname: "name",
  medication: "name",
  medicationname: "name",
  ndc: "ndc",
  packagendc: "ndc",
  ndccode: "ndc",
  ndcnumber: "ndc",
  manufacturer: "manufacturer",
  manufacturername: "manufacturer",
  company: "manufacturer",
  companyname: "manufacturer",
  labeler: "manufacturer",
  strength: "strength",
  dosagestrength: "strength",
  concentration: "strength",
  dosageform: "dosage_form",
  form: "dosage_form",
  dosage: "dosage_form",
  inventoryquantity: "inventory_quantity",
  inventory: "inventory_quantity",
  quantity: "inventory_quantity",
  qty: "inventory_quantity",
  onhand: "inventory_quantity",
  stock: "inventory_quantity",
  openpurchaseorders: "open_purchase_orders",
  purchaseorders: "open_purchase_orders",
  openpos: "open_purchase_orders",
  pos: "open_purchase_orders",
  openorders: "open_purchase_orders",
};

/** Split CSV text into rows of cells, honoring quoted fields. */
function splitCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  const pushCell = () => {
    row.push(cell);
    cell = "";
  };
  const pushRow = () => {
    pushCell();
    rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      pushCell();
    } else if (ch === "\n") {
      pushRow();
    } else if (ch !== "\r") {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) pushRow();
  return rows;
}

/**
 * Parse a product-list CSV string. First row is the header; recognized
 * columns: product name (required), NDC, manufacturer, strength,
 * dosage form, inventory quantity, open purchase orders (common header
 * variants accepted, case-insensitive). Rows without a product name
 * are skipped and reported — never silently dropped.
 */
export function parseProductsCsv(csv: string): CsvParseResult {
  const errors: string[] = [];
  const rows = splitCsvRows(csv).filter((r) => r.some((c) => c.trim().length > 0));
  if (rows.length === 0) {
    return { products: [], errors: ["CSV input is empty — no header row found."] };
  }
  const header = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const colField: Array<keyof ProductInput | null> = header.map(
    (h) => CSV_HEADER_ALIASES[h] ?? null
  );
  if (!colField.includes("name")) {
    return {
      products: [],
      errors: [
        "CSV header has no product name column. Recognized name headers: product name, product, name, drug name, medication.",
      ],
    };
  }
  const products: ProductInput[] = [];
  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r];
    const product: Record<string, unknown> = {};
    for (let c = 0; c < colField.length; c++) {
      const field = colField[c];
      if (!field) continue;
      const value = (cells[c] ?? "").trim();
      if (!value) continue;
      if (field === "inventory_quantity" || field === "open_purchase_orders") {
        const n = Number(value.replace(/,/g, ""));
        if (Number.isNaN(n)) {
          errors.push(`Row ${r + 1}: ${field.replace(/_/g, " ")} "${value}" is not a number — ignored.`);
        } else {
          product[field] = n;
        }
      } else {
        product[field] = value;
      }
    }
    if (typeof product.name !== "string" || !product.name) {
      errors.push(`Row ${r + 1}: missing product name — row skipped.`);
      continue;
    }
    products.push(product as unknown as ProductInput);
  }
  return { products, errors };
}

// --- Matching ---

interface MatchContext {
  snap: LoadedSnapshot;
  presentations: PresentationRecord[];
  retrievedAtBySource: Record<string, string>;
  sourceNameById: Map<string, string>;
}

function toMatchedRecord(
  p: PresentationRecord,
  level: number,
  ctx: MatchContext
): MatchedRecord {
  const sourceId = p.source_id || "unknown";
  return {
    event_id: parentEventId(p.event_id),
    presentation_event_id: p.event_id,
    generic_name: p.generic_name,
    presentation: p.presentation ?? null,
    package_ndc: p.package_ndc ?? null,
    company_name: p.company_name ?? null,
    dosage_form: p.dosage_form ?? null,
    status: p.status,
    first_posted_date: p.first_posted_date ?? null,
    last_update_date: p.last_update_date ?? null,
    resolved_date: p.resolved_date ?? null,
    shortage_reason: p.shortage_reason ?? null,
    source_id: sourceId,
    source_name: ctx.sourceNameById.get(sourceId) || sourceId,
    source_url: p.source_url ?? null,
    retrieval_date: ctx.retrievedAtBySource[sourceId] ?? null,
    match_level: level,
    matching_method: METHOD_LABELS[level],
  };
}

function statusSentence(rec: MatchedRecord): string {
  const label = STATUS_LABELS[rec.status as ShortageStatus] || rec.status;
  return `The matched record is ${label}, as reported by ${rec.source_name}.`;
}

/** Match one supplied product against the snapshot's presentations. */
export function matchProduct(product: ProductInput, ctx: MatchContext): Finding {
  const snapshotId = `${ctx.snap.snapshot.asset_id || "GA-01"}:${ctx.snap.snapshot.snapshot_date}`;
  const base: Omit<Finding, "review_status" | "note"> = {
    product,
    match_level: null,
    matching_method: null,
    matched_record: null,
    matches: [],
    matches_total: 0,
    snapshot_id: snapshotId,
    snapshot_date: ctx.snap.snapshot.snapshot_date,
  };

  const productNdc = normalizeNdc(product.ndc);
  const productNameNorm = normalizeText(product.name);
  const productIngredients = ingredientTokens(product.name);
  const productStrength = parseStrength(product.strength);
  const productForm = formKey(product.dosage_form);
  const productCompany = normalizeCompany(product.manufacturer);

  const byLevel = new Map<number, PresentationRecord[]>();
  const add = (level: number, p: PresentationRecord) => {
    const arr = byLevel.get(level) || [];
    arr.push(p);
    byLevel.set(level, arr);
  };

  for (const p of ctx.presentations) {
    const genericNorm = normalizeText(p.generic_name);
    const presNameNorm = normalizeText(presentationNamePart(p.presentation));
    const presStrength = parseStrength(p.presentation);
    const presForm = formKey(p.dosage_form);
    const strengthOk = strengthsEqual(productStrength, presStrength);
    const formOk = productForm !== "" && presForm !== "" && productForm === presForm;

    // Level 1 — exact identifier (NDC).
    if (productNdc && p.package_ndc && normalizeNdc(p.package_ndc) === productNdc) {
      add(1, p);
      continue;
    }
    // Level 2 — exact product + presentation: name exact (generic or
    // presentation name part) AND strength equal AND form equal.
    const nameExact = productNameNorm === genericNorm || productNameNorm === presNameNorm;
    if (nameExact && productStrength && strengthOk && formOk) {
      add(2, p);
      continue;
    }
    // Level 3 — manufacturer + product (exact generic name).
    if (productCompany && normalizeCompany(p.company_name) === productCompany && productNameNorm === genericNorm) {
      add(3, p);
      continue;
    }
    // Level 4 — ingredient + strength + dosage form.
    const genericTokens = new Set(textTokens(p.generic_name));
    const ingredientSubset =
      productIngredients.length > 0 && productIngredients.every((t) => genericTokens.has(t));
    if (ingredientSubset && productStrength && strengthOk && formOk) {
      add(4, p);
      continue;
    }
    // Level 5 — possible match: ingredient-token overlap or substring.
    const presNameTokens = new Set(textTokens(presentationNamePart(p.presentation)));
    const tokenOverlap = productIngredients.some(
      (t) => genericTokens.has(t) || presNameTokens.has(t)
    );
    const substring =
      productNameNorm.length >= 4 &&
      (genericNorm.includes(productNameNorm) || productNameNorm.includes(genericNorm));
    if (tokenOverlap || substring) {
      add(5, p);
    }
  }

  const strongest = [1, 2, 3, 4, 5].find((l) => (byLevel.get(l) || []).length > 0);
  if (!strongest) {
    return { ...base, review_status: "no_match_identified", note: NO_MATCH_STATEMENT };
  }

  const candidates = byLevel.get(strongest)!;
  const matches = candidates
    .slice(0, MAX_MATCHES_PER_FINDING)
    .map((p) => toMatchedRecord(p, strongest, ctx));
  const primary = matches[0];

  // Identifier conflict: an NDC match whose record disagrees with the
  // supplied catalog information (manufacturer, or the drug name the
  // NDC actually points to).
  let conflictReason: string | null = null;
  if (strongest === 1) {
    if (productCompany && normalizeCompany(primary.company_name) !== productCompany) {
      conflictReason =
        `the supplied manufacturer ("${product.manufacturer}") does not agree with the matched record's company ("${primary.company_name || "not listed"}")`;
    } else {
      const genericTokens = new Set(textTokens(primary.generic_name));
      const nameAgrees = productIngredients.some((t) => genericTokens.has(t));
      if (productIngredients.length > 0 && !nameAgrees) {
        conflictReason =
          `the supplied product name ("${product.name}") does not agree with the drug the NDC identifies ("${primary.generic_name}")`;
      }
    }
  }

  const ndcNote =
    strongest > 1 && product.ndc && productNdc && primary.package_ndc &&
    normalizeNdc(primary.package_ndc) !== productNdc
      ? " The supplied NDC does not match the matched record's package NDC."
      : "";

  const levelNotes: Record<number, string> = {
    1: "Exact identifier match: the supplied NDC matches the package NDC of a record in this snapshot.",
    2: "Exact product and presentation match: name, strength, and dosage form match a record in this snapshot.",
    3: "Manufacturer and product match: the supplied manufacturer and product name match a record in this snapshot. Presentation-level identity (strength, form, NDC) was not confirmed.",
    4: "Ingredient, strength, and dosage-form match: a record for the same ingredient at the same strength and form is in this snapshot. The exact presentation was not confirmed.",
    5: "Possible match requiring human review: the supplied name partially matches a record in this snapshot; strength, form, or identifier could not be confirmed.",
  };

  if (conflictReason) {
    return {
      ...base,
      review_status: "identifier_conflict",
      match_level: 1,
      matching_method: METHOD_LABELS[1],
      matched_record: primary,
      matches,
      matches_total: candidates.length,
      note:
        `Identifier conflict: the supplied NDC matches a record in this snapshot, but ${conflictReason}. ` +
        `A human should verify the catalog identifier. ${statusSentence(primary)}`,
    };
  }

  return {
    ...base,
    review_status: strongest === 5 ? "review_required" : "potential_match",
    match_level: strongest,
    matching_method: METHOD_LABELS[strongest],
    matched_record: primary,
    matches,
    matches_total: candidates.length,
    note: `${levelNotes[strongest]} ${statusSentence(primary)}${ndcNote}`,
  };
}

export function countFindings(findings: Finding[]): ExposureCounts {
  const counts: ExposureCounts = {
    products_reviewed: findings.length,
    potential_match: 0,
    review_required: 0,
    identifier_conflict: 0,
    no_match_identified: 0,
  };
  for (const f of findings) counts[f.review_status]++;
  return counts;
}

/** Matched findings grouped by source — FDA and ASHP never merged. */
export function countsBySource(
  findings: Finding[]
): Record<string, { source_name: string; potential_match: number; review_required: number; identifier_conflict: number }> {
  const out: Record<string, { source_name: string; potential_match: number; review_required: number; identifier_conflict: number }> = {};
  for (const f of findings) {
    if (!f.matched_record || f.review_status === "no_match_identified") continue;
    const id = f.matched_record.source_id;
    if (!out[id]) {
      out[id] = {
        source_name: f.matched_record.source_name,
        potential_match: 0,
        review_required: 0,
        identifier_conflict: 0,
      };
    }
    out[id][f.review_status as "potential_match" | "review_required" | "identifier_conflict"]++;
  }
  return out;
}

// --- Tool-result plumbing (mirrors shortages.ts shapes) ---

function unavailableExposure(reason: string): ToolResult {
  const text = `The exposure assessment isn't available right now — ${reason}. Nothing was assessed. Try again in a bit.`;
  return {
    success: false,
    isError: true,
    text,
    structured: {
      kind: "exposure_unavailable",
      success: false,
      error: text,
      snapshot_date: null,
      fell_back_from: null,
      sources: [],
      disclaimer: DISCLAIMER,
      stale: false,
      headline_change: null,
      comparison: null,
      evidence: null,
    },
  };
}

function commonFields(
  snap: LoadedSnapshot,
  change: ChangeReport | null,
  evidence: EvidenceRecord
) {
  return {
    snapshot_date: snap.snapshot.snapshot_date,
    fell_back_from: snap.fellBackFrom,
    sources: sourceList(snap.snapshot),
    disclaimer: DISCLAIMER,
    stale: isStale(snap.snapshot.snapshot_date),
    headline_change: change ? change.headline_change : null,
    comparison: change
      ? {
          previous_date: change.previous_date,
          counts: change.counts,
          methodology: change.methodology,
          limitations: change.limitations,
        }
      : null,
    evidence,
  };
}

function findingLine(f: Finding): string {
  const inv =
    f.product.inventory_quantity !== undefined || f.product.open_purchase_orders !== undefined
      ? ` (supplied inventory quantity: ${f.product.inventory_quantity ?? "not supplied"}; open purchase orders: ${f.product.open_purchase_orders ?? "not supplied"})`
      : "";
  const statusLabel: Record<ReviewStatus, string> = {
    potential_match: "Potential match",
    review_required: "Review required",
    identifier_conflict: "Identifier conflict",
    no_match_identified: "No match identified",
  };
  const level = f.match_level ? ` (Level ${f.match_level}: ${f.matching_method})` : "";
  const rec = f.matched_record
    ? ` Matched record: ${f.matched_record.generic_name}${f.matched_record.presentation ? ` — ${f.matched_record.presentation}` : ""} [${f.matched_record.event_id}]. Source: ${f.matched_record.source_name}${f.matched_record.source_url ? ` (${f.matched_record.source_url})` : ""}. Retrieved ${f.matched_record.retrieval_date || "date not recorded"}. Snapshot ${f.snapshot_date}.`
    : ` Snapshot ${f.snapshot_date}.`;
  return `- ${f.product.name}${inv} — ${statusLabel[f.review_status]}${level}. ${f.note}${rec}`;
}

// --- assess_product_exposure ---

export function assessProductExposure(
  products: ProductInput[],
  csvErrors: string[] = []
): ToolResult {
  const snap = ensureSnapshot();
  if (!snap.ok) {
    return unavailableExposure("the snapshot files could not be read");
  }
  const pres = ensurePresentations(snap);
  if (!pres.ok) {
    return unavailableExposure(
      `presentation-level records could not be read (${pres.error}); identifier, manufacturer, and strength matching cannot run without them`
    );
  }
  if (products.length === 0) {
    return unavailableExposure("no products were supplied to assess");
  }
  if (products.length > MAX_PRODUCTS) {
    return unavailableExposure(
      `the product list has ${products.length} products; the limit is ${MAX_PRODUCTS} per assessment`
    );
  }

  const ctx: MatchContext = {
    snap,
    presentations: pres.presentations,
    retrievedAtBySource: pres.retrievedAtBySource,
    sourceNameById: new Map(snap.snapshot.sources.map((s) => [s.source_id, s.source_name])),
  };
  const findings = products.map((p) => matchProduct(p, ctx));
  const counts = countFindings(findings);
  const bySource = countsBySource(findings);

  const limitations: string[] = [...pres.warnings];
  // ASHP separation: when no record-grain ASHP data is in the snapshot,
  // say so — matching ran against the sources that carry records.
  const recordSourceIds = new Set(pres.presentations.map((p) => p.source_id || "unknown"));
  for (const s of snap.snapshot.sources) {
    if (!recordSourceIds.has(s.source_id)) {
      limitations.push(
        `${s.source_name} contributes a source total to this snapshot but no record-level data, so matching ran against the sources with records (${[...recordSourceIds].join(", ")}). ${s.source_name} counts are reported separately in the snapshot totals and were not merged into these findings.`
      );
    }
  }
  const unparsedStrength = products.filter(
    (p) => p.strength && !parseStrength(p.strength)
  ).length;
  if (unparsedStrength > 0) {
    limitations.push(
      `${unparsedStrength} supplied strength value(s) could not be parsed into an amount and unit, so strength-based levels (2 and 4) could not be claimed for those products.`
    );
  }
  if (csvErrors.length > 0) {
    limitations.push(`CSV input: ${csvErrors.join(" ")}`);
  }

  const ev = evidenceForExposure(snap, counts, pres.presentations.length, limitations);
  const change = compareLatest();
  const common = commonFields(snap, change, ev);

  const shown = findings.slice(0, MAX_TEXT_FINDINGS);
  const more =
    findings.length > shown.length
      ? `\nShowing ${shown.length} of ${findings.length} findings in this text; the structured result carries all of them.`
      : "";
  const body =
    `Exposure assessment against the ${snap.snapshot.snapshot_date} snapshot (${pres.presentations.length} presentation records): ` +
    `${counts.products_reviewed} products reviewed — ${counts.potential_match} potential match${counts.potential_match === 1 ? "" : "es"}, ` +
    `${counts.review_required} requiring review, ${counts.identifier_conflict} identifier conflict${counts.identifier_conflict === 1 ? "" : "s"}, ` +
    `${counts.no_match_identified} with no match identified.\n` +
    `${shown.map(findingLine).join("\n")}${more}\n` +
    `Method: ${HIERARCHY_METHODOLOGY}\n` +
    `${EXPOSURE_BOUNDARY}`;
  const text = `${body}\n\n${attestationStatement(ev)}\n\n${snapshotFooter(snap.snapshot, snap.fellBackFrom)}`;

  return {
    success: true,
    text,
    structured: {
      kind: "exposure_assessment",
      success: true,
      ...common,
      products_reviewed: counts.products_reviewed,
      counts: {
        potential_match: counts.potential_match,
        review_required: counts.review_required,
        identifier_conflict: counts.identifier_conflict,
        no_match_identified: counts.no_match_identified,
      },
      by_source: bySource,
      findings,
      methodology: HIERARCHY_METHODOLOGY,
      boundary: EXPOSURE_BOUNDARY,
      limitations,
    },
  };
}

export const EXA_METHODOLOGY_ADDENDUM =
  " Exa Decisions proposals (when EXA_API_KEY is configured) are advisory name-identity suggestions attached to Level 5 and no-match findings for the human reviewer. A proposal never changes a review status and never attests a shortage fact; the snapshot record remains the only source of record.";

/**
 * assess_product_exposure plus advisory Exa Decisions proposals.
 *
 * Runs the deterministic five-level assessment first, then — only
 * when EXA_API_KEY is configured — asks Exa which snapshot generic
 * name each Level 5 (review_required) or no-match product most
 * likely refers to. Proposals attach to findings as `exa_proposal`
 * and are appended to the finding note. Review statuses, counts,
 * and matched records are never altered by a proposal. Any Exa
 * failure leaves the finding exactly as the deterministic pass
 * produced it (fail-open).
 */
export async function assessProductExposureWithExa(
  products: ProductInput[],
  csvErrors: string[] = [],
  proposeFn: typeof proposeGenericMatch = proposeGenericMatch,
  env: NodeJS.ProcessEnv = process.env
): Promise<ToolResult> {
  const result = assessProductExposure(products, csvErrors);
  if (!result.success || !exaEnabled(env)) return result;

  const structured = result.structured as { findings?: Finding[]; methodology?: string };
  const findings = structured.findings;
  if (!findings || findings.length === 0) return result;

  const fuzzy = findings.filter(
    (f) => f.review_status === "review_required" || f.review_status === "no_match_identified"
  );
  if (fuzzy.length === 0) return result;

  const snap = ensureSnapshot();
  if (!snap.ok) return result;
  const pres = ensurePresentations(snap);
  if (!pres.ok) return result;
  const candidates = [...new Set(pres.presentations.map((p) => p.generic_name))];

  let attached = 0;
  for (const f of fuzzy) {
    const proposal = await proposeFn(f.product.name, candidates, fetch, env);
    f.exa_proposal = proposal;
    if (proposal) {
      const oldLine = findingLine(f);
      f.note = `${f.note} ${proposal.note}`;
      result.text = result.text.replace(oldLine, findingLine(f));
      attached++;
    }
  }

  if (attached > 0 && typeof structured.methodology === "string") {
    structured.methodology = structured.methodology + EXA_METHODOLOGY_ADDENDUM;
  }
  return result;
}

// --- generate_exposure_report ---

const REVIEW_STATUSES: ReviewStatus[] = [
  "potential_match",
  "review_required",
  "identifier_conflict",
  "no_match_identified",
];

/** Minimal shape check for findings handed to the report tool. */
export function validateFindings(input: unknown): { ok: true; findings: Finding[] } | { ok: false; error: string } {
  if (!Array.isArray(input) || input.length === 0) {
    return { ok: false, error: "findings must be a non-empty array, as returned by assess_product_exposure" };
  }
  for (const [i, f] of input.entries()) {
    if (typeof f !== "object" || f === null) {
      return { ok: false, error: `findings[${i}] is not an object` };
    }
    const rec = f as Record<string, unknown>;
    const product = rec.product as Record<string, unknown> | undefined;
    if (!product || typeof product.name !== "string" || !product.name) {
      return { ok: false, error: `findings[${i}] has no product.name` };
    }
    if (typeof rec.review_status !== "string" || !(REVIEW_STATUSES as string[]).includes(rec.review_status)) {
      return { ok: false, error: `findings[${i}] has an unrecognized review_status` };
    }
  }
  return { ok: true, findings: input as Finding[] };
}

export function generateExposureReport(
  findingsInput: unknown,
  organization?: string
): ToolResult {
  const validated = validateFindings(findingsInput);
  if (!validated.ok) {
    return unavailableExposure(`the supplied findings could not be used (${validated.error})`);
  }
  const findings = validated.findings;

  const snap = ensureSnapshot();
  if (!snap.ok) {
    return unavailableExposure("the snapshot files could not be read");
  }

  const counts = countFindings(findings);
  const bySource = countsBySource(findings);
  const findingsSnapshotDate =
    typeof findings[0].snapshot_date === "string" ? findings[0].snapshot_date : null;

  const limitations: string[] = [];
  if (findingsSnapshotDate && findingsSnapshotDate !== snap.snapshot.snapshot_date) {
    limitations.push(
      `These findings were assessed against the ${findingsSnapshotDate} snapshot; the current snapshot is ${snap.snapshot.snapshot_date}. Re-run assess_product_exposure for findings against the current snapshot.`
    );
  }
  limitations.push(
    "This report formats findings produced by assess_product_exposure; it does not re-run matching. Each finding's evidence (source, record, dates) rides in the finding itself."
  );

  const pres = ensurePresentations(snap);
  const ev = evidenceForExposure(
    snap,
    counts,
    pres.ok ? pres.presentations.length : 0,
    limitations
  );
  const change = compareLatest();
  const common = commonFields(snap, change, ev);

  const reportDate = findingsSnapshotDate || snap.snapshot.snapshot_date;
  const shown = findings.slice(0, MAX_REPORT_TEXT_FINDINGS);
  const more =
    findings.length > shown.length
      ? `\nShowing ${shown.length} of ${findings.length} findings in this text; the structured report carries all of them.`
      : "";
  const orgLine = organization ? `\nOrganization: ${organization}` : "";
  const body =
    `Pearls Evolution Exposure Report\n` +
    `Snapshot: ${reportDate} (${snap.snapshot.asset_id || "GA-01"})${orgLine}\n\n` +
    `${EXPOSURE_BOUNDARY}\n\n` +
    `${counts.products_reviewed} Products reviewed\n` +
    `${counts.potential_match} Potential matches\n` +
    `${counts.review_required} Require investigation\n` +
    `${counts.identifier_conflict} Identifier conflicts\n` +
    `${counts.no_match_identified} No match identified\n\n` +
    `Findings:\n${shown.map(findingLine).join("\n")}${more}\n\n` +
    `Method: ${HIERARCHY_METHODOLOGY}`;
  const text = `${body}\n\n${attestationStatement(ev)}\n\n${snapshotFooter(snap.snapshot, snap.fellBackFrom)}`;

  return {
    success: true,
    text,
    structured: {
      kind: "exposure_report",
      success: true,
      ...common,
      report_title: "Pearls Evolution Exposure Report",
      organization: organization ?? null,
      findings_snapshot_date: findingsSnapshotDate,
      products_reviewed: counts.products_reviewed,
      counts: {
        potential_match: counts.potential_match,
        require_investigation: counts.review_required,
        identifier_conflict: counts.identifier_conflict,
        no_match_identified: counts.no_match_identified,
      },
      by_source: bySource,
      findings,
      methodology: HIERARCHY_METHODOLOGY,
      boundary: EXPOSURE_BOUNDARY,
      limitations,
    },
  };
}
