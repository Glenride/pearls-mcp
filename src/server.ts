/**
 * PEARLS | ShortageSignal — MCP server (v1.2.3).
 *
 * One MCP server, one POST /mcp Streamable HTTP endpoint, serving two
 * platforms:
 *   - ChatGPT (MCP Apps UI card at ui://widget/pearls/v1.html)
 *   - Claude (remote MCP connector — Claude ignores the widget; the
 *     tools and their text answers are the product)
 *
 * Evidence-First (ATTESTATION.md): every data-tool result carries an
 * Evidence Record in structuredContent.evidence, and every text
 * answer carries the attestation line. The AI is the interface; the
 * evidence is the product. Never a claim without its provenance.
 *
 * Decoupled UI (per the official plugin docs): the three data tools
 * carry NO widget template. Only render_shortage_widget owns the
 * template, via _meta.ui.resourceUri (MCP Apps standard). No legacy
 * Skybridge MIME, no openai/outputTemplate on any tool.
 *
 * The widget bundle (web/dist/component.js) is read LAZILY inside the
 * resource callback — never at import or startup — so the server
 * starts clean even before the web bundle is built. Data tools work
 * headless regardless.
 *
 * Data: the GA-01 weekly snapshot files, read-only, latest dated dir
 * resolved dynamically. Summary results and individual records only;
 * the tools do not return the complete dataset. Every answer
 * carries the snapshot date, the sources (FDA openFDA + ASHP), and
 * the line "research context, not clinical guidance."
 *
 * Run: npm install && npm run dev   (http://localhost:8787/mcp)
 */

import express from "express";
import cors from "cors";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";
import { getDrugShortageRecord, getDrugShortageById, getShortageSnapshot, searchShortages } from "./shortages.js";
import { assessProductExposure, assessProductExposureWithExa, generateExposureReport, parseProductsCsv } from "./exposure.js";
import { attestationStatement, type EvidenceRecord } from "./evidence.js";
import { SERVER_INSTRUCTIONS, STATUS_VALUES } from "./pearls.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const WIDGET_URI = "ui://widget/pearls/v1.html";
const COMPONENT_PATH = join(__dirname, "..", "web", "dist", "component.js");

// --- Output schemas (the SDK validates structuredContent against
// --- these; every field the tools return is declared) ---

const sourceSchema = z.object({
  source_id: z.string(),
  source_name: z.string(),
  source_url: z.string().optional(),
});

// Nullable fields as string|null unions. Zod v4 emits these as
// {"type": ["string","null"]} — legal JSON Schema, accepted by both
// target platforms (ChatGPT Apps, Claude MCP). The MCP Inspector
// --strict check flags type arrays as a portability warning for
// single-type dialects (e.g. Gemini function declarations); accepted
// here, 0 errors. v1.1: 26 nullable type-array notes (14 base + 12
// from the Evidence Record schema) + 6 deliberate additionalProperties
// passthroughs on event/totals records (heterogeneous fields;
// constraining them would break passthrough). 32 warnings total.
const nullableString = z.union([z.string(), z.null()]);

const comparisonSchema = z.object({
  previous_date: nullableString,
  counts: z.object({
    newly_observed: z.number(),
    status_changes: z.number(),
    updated: z.number(),
    resolved: z.number(),
    removed: z.number(),
    uncertain: z.number(),
  }),
  methodology: z.string(),
  limitations: z.array(z.string()),
});

// Evidence Record (ATTESTATION.md §7, v1.1). Every data-tool result
// carries one in structuredContent.evidence; the error path carries
// null (nothing was read, so there is nothing to attest from).
const evidenceSchema = z.object({
  claim: z.string(),
  source: z.string(),
  source_record: z.object({
    event_id: nullableString,
    source_id: z.string(),
    source_url: nullableString,
    source_urls: z.array(z.string()),
  }),
  source_date: z.object({
    first_reported: nullableString,
    last_updated: nullableString,
  }),
  captured: z.object({
    snapshot_date: z.string(),
    snapshot_dir: z.string(),
    verified_at: z.string(),
  }),
  verification: z.object({
    checked: z.array(z.string()),
    not_verified: z.array(z.string()),
  }),
  limitations: z.array(z.string()),
});

const commonShape = {
  snapshot_date: nullableString,
  fell_back_from: nullableString,
  sources: z.array(sourceSchema),
  disclaimer: z.string(),
  stale: z.boolean(),
  headline_change: nullableString,
  comparison: z.union([comparisonSchema, z.null()]),
  evidence: z.union([evidenceSchema, z.null()]),
};

const eventSchema = z.looseObject({
  event_id: z.string(),
  generic_name: z.string(),
  status: z.string(),
});

const searchOutputSchema = z.object({
  kind: z.string(),
  success: z.boolean(),
  error: z.string().optional(),
  ...commonShape,
  query: z.string(),
  status_filter: nullableString,
  count: z.number(),
  total_matching: z.number(),
  results: z.array(eventSchema),
  found: z.boolean(),
});

const drugOutputSchema = z.object({
  kind: z.string(),
  success: z.boolean(),
  error: z.string().optional(),
  ...commonShape,
  generic_name: z.string(),
  found: z.boolean(),
  ambiguous: z.boolean().optional(),
  candidates: z
    .array(
      z.object({
        event_id: z.string(),
        generic_name: z.string(),
        dosage_form: z.string().optional(),
        status: z.string(),
      })
    )
    .optional(),
  clarifying_question: z.string().optional(),
  event: eventSchema.optional(),
});

const snapshotOutputSchema = z.object({
  kind: z.string(),
  success: z.boolean(),
  error: z.string().optional(),
  ...commonShape,
  totals: z
    .looseObject({
      event_count: z.number(),
      method_line: z.string(),
      notes: z.string(),
    })
    .optional(),
  change: z
    .union([
      z.looseObject({
        previous_date: nullableString,
        counts: z.object({
          newly_observed: z.number(),
          status_changes: z.number(),
          updated: z.number(),
          resolved: z.number(),
          removed: z.number(),
          uncertain: z.number(),
        }),
        methodology: z.string(),
        limitations: z.array(z.string()),
      }),
      z.null(),
    ])
    .optional(),
  found: z.boolean().optional(),
});

// Pearls Evolution (Phase 0, branch-only): exposure findings. Matched
// records and findings are loose objects — core fields declared, the
// rest passes through (same passthrough approach as eventSchema).
const matchedRecordSchema = z.looseObject({
  event_id: z.string(),
  presentation_event_id: z.string(),
  generic_name: z.string(),
  status: z.string(),
  source_id: z.string(),
  source_name: z.string(),
  match_level: z.number(),
  matching_method: z.string(),
});

const findingSchema = z.looseObject({
  product: z.looseObject({ name: z.string() }),
  review_status: z.string(),
  match_level: z.union([z.number(), z.null()]),
  matching_method: nullableString,
  matched_record: z.union([matchedRecordSchema, z.null()]),
  matches: z.array(matchedRecordSchema),
  matches_total: z.number(),
  snapshot_id: z.string(),
  snapshot_date: z.string(),
  note: z.string(),
});

const bySourceSchema = z.record(
  z.string(),
  z.object({
    source_name: z.string(),
    potential_match: z.number(),
    review_required: z.number(),
    identifier_conflict: z.number(),
  })
);

const assessOutputSchema = z.object({
  kind: z.string(),
  success: z.boolean(),
  error: z.string().optional(),
  ...commonShape,
  products_reviewed: z.number().optional(),
  counts: z
    .object({
      potential_match: z.number(),
      review_required: z.number(),
      identifier_conflict: z.number(),
      no_match_identified: z.number(),
    })
    .optional(),
  by_source: bySourceSchema.optional(),
  findings: z.array(findingSchema).optional(),
  methodology: z.string().optional(),
  boundary: z.string().optional(),
  limitations: z.array(z.string()).optional(),
});

const reportOutputSchema = z.object({
  kind: z.string(),
  success: z.boolean(),
  error: z.string().optional(),
  ...commonShape,
  report_title: z.string().optional(),
  organization: nullableString.optional(),
  findings_snapshot_date: nullableString.optional(),
  products_reviewed: z.number().optional(),
  counts: z
    .object({
      potential_match: z.number(),
      require_investigation: z.number(),
      identifier_conflict: z.number(),
      no_match_identified: z.number(),
    })
    .optional(),
  by_source: bySourceSchema.optional(),
  findings: z.array(findingSchema).optional(),
  methodology: z.string().optional(),
  boundary: z.string().optional(),
  limitations: z.array(z.string()).optional(),
});

const productInputSchema = z.object({
  name: z
    .string()
    .min(1)
    .describe("Product name as it appears in the organization's catalog, e.g. 'Atropine Sulfate Injection'. Required."),
  ndc: z
    .string()
    .optional()
    .describe("Package NDC, dashed (e.g. '50458-575-01') or 11-digit. Enables Level 1 exact identifier matching."),
  manufacturer: z
    .string()
    .optional()
    .describe("Manufacturer or labeler name, e.g. 'Janssen Pharmaceuticals'. Enables Level 3 matching and identifier-conflict detection."),
  strength: z
    .string()
    .optional()
    .describe("Strength as supplied, e.g. '155 mg', '1 mg/1 mL', '2g/100mL'. Enables Level 2 and Level 4 matching."),
  dosage_form: z
    .string()
    .optional()
    .describe("Dosage form, e.g. 'Injection', 'Tablet', 'Capsule, Extended Release'. Enables Level 2 and Level 4 matching."),
  inventory_quantity: z
    .number()
    .optional()
    .describe("Inventory quantity from the catalog. Carried into the finding as supplied context; never used to make purchasing recommendations."),
  open_purchase_orders: z
    .number()
    .optional()
    .describe("Open purchase order count from the catalog. Carried into the finding as supplied context only."),
});

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, openWorldHint: false } as const;

// --- Widget HTML: lazy read, never at import/startup ---

function widgetHtml(): string {
  const component = readFileSync(COMPONENT_PATH, "utf8");
  return (
    `<!doctype html><html lang="en"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<title>Pearls ShortageSignal</title></head>` +
    `<body><div id="root"></div>` +
    `<script type="module">${component.replace(/<\/script/gi, "<\\/script")}</script>` +
    `</body></html>`
  );
}

function createServer() {
  const server = new McpServer(
    { name: "pearls", version: "1.2.3" },
    { instructions: SERVER_INSTRUCTIONS }
  );

  // UI resource: MCP Apps standard MIME, versioned URI (cache key).
  // The bundle is read lazily per resource read; a missing bundle
  // fails the resource read, never server startup.
  registerAppResource(
    server,
    "pearls-widget",
    WIDGET_URI,
    {
      _meta: {
        ui: { prefersBorder: true, csp: {} },
        "openai/ui": { availableDisplayModes: ["inline"] },
        "openai/widgetDescription":
          "Pearls ShortageSignal card: drug shortage record status, snapshot date, and sources.",
      },
    },
    async () => ({
      contents: [
        {
          uri: WIDGET_URI,
          mimeType: RESOURCE_MIME_TYPE,
          text: widgetHtml(),
          _meta: {
            ui: { prefersBorder: true, csp: {} },
            "openai/ui": { availableDisplayModes: ["inline"] },
          },
        },
      ],
    })
  );

  // 1 — Search shortages (data tool: NO template) ----------------------
  server.registerTool(
    "search_shortages",
    {
      title: "Search drug shortages",
      description:
        "Search the latest weekly drug shortage snapshot for medications whose generic name contains the query text. Matching is a case-insensitive substring match on generic name only — no fuzzy matching, no brand-name or ingredient expansion. Use this when the user asks whether a medication has a reported shortage record, wants to find drugs in the dataset, or needs candidate records before retrieving one in full. Parameters: query (required) — medication name text to match, e.g. 'atropine'; status (optional) — restrict results to one status value: currently_in_shortage, resolved, or to_be_discontinued. Returns up to 10 matching records (no pagination; total_matching reports the full number of matches and count the number returned). Each result carries event_id, generic_name, dosage_form, status, presentation_count, first_posted_date, last_update_date, resolved_date, and shortage_reason where available. Every result also carries snapshot_date, sources, headline_change, the latest-vs-previous snapshot comparison, and an Evidence Record (evidence: source, source record, source dates, verified time, what was checked and what was not) — cite these fields. Use get_drug_shortage_record for the full details of one identified result. found=false means the drug is not in this snapshot, not that it is definitively free of shortage. Do not use for general pharmacology, treatment advice, medication substitutions, or local pharmacy inventory.",
      inputSchema: {
        query: z
          .string()
          .min(1)
          .describe("Medication name text matched as a case-insensitive substring of the generic name, e.g. 'atropine'. Partial names match; brand names and misspellings do not."),
        status: z
          .enum(STATUS_VALUES)
          .optional()
          .describe("Optional status filter — one of: currently_in_shortage, resolved, to_be_discontinued. Omit to return matches in any status."),
      },
      outputSchema: searchOutputSchema.shape,
      annotations: READ_ONLY,
      _meta: {
        "openai/toolInvocation/invoking": "Checking the snapshot",
        "openai/toolInvocation/invoked": "Shortage search ready",
      },
    },
    async ({ query, status }) => {
      const r = searchShortages(query, status);
      return {
        content: [{ type: "text" as const, text: r.text }],
        structuredContent: r.structured,
        ...(r.isError ? { isError: true } : {}),
      };
    }
  );

  // 2 — One drug shortage record (data tool: NO template) -------------
  server.registerTool(
    "get_drug_shortage_record",
    {
      title: "Get drug shortage record",
      description:
        "Retrieve the detailed shortage record for one identified medication from the latest weekly drug shortage snapshot. Parameter: generic_name (required) — the medication's generic name, e.g. 'Atropine Sulfate Injection'. Matching is case-insensitive: an exact generic-name match is used when one exists, otherwise a substring match. This tool is keyed by name only — it does not accept an event_id (event_id is the identifier render_shortage_widget uses to display a record). When the name is uncertain, partial, or could match several records, call search_shortages first and pass a returned generic_name. How this differs from search_shortages: search lists up to 10 substring matches; this tool returns the single full record for one drug — or, when several records match, ambiguous=true with candidates (event_id, generic_name, dosage_form, status) and a clarifying_question instead of selecting one arbitrarily. On a single match it returns the full event: status (currently_in_shortage, resolved, or to_be_discontinued), dosage_form, presentation_count, first_posted_date, last_update_date, resolved_date, shortage_reason, and source references, plus snapshot_date, sources, and an Evidence Record (evidence) — cite these fields. found=false means the drug is not in this snapshot, not that it is free of shortage. Does not establish local availability or clinical suitability.",
      inputSchema: {
        generic_name: z
          .string()
          .min(1)
          .describe("Generic medication name, e.g. 'Atropine Sulfate Injection'. Exact name preferred (case-insensitive); a partial name falls back to substring matching and may return ambiguous candidates. Use search_shortages first if unsure of the exact name."),
      },
      outputSchema: drugOutputSchema.shape,
      annotations: READ_ONLY,
      _meta: {
        "openai/toolInvocation/invoking": "Checking the snapshot",
        "openai/toolInvocation/invoked": "Drug shortage record ready",
      },
    },
    async ({ generic_name }) => {
      const r = getDrugShortageRecord(generic_name);
      return {
        content: [{ type: "text" as const, text: r.text }],
        structuredContent: r.structured,
        ...(r.isError ? { isError: true } : {}),
      };
    }
  );

  // 3 — Weekly snapshot totals (data tool: NO template) ----------------
  server.registerTool(
    "get_shortage_snapshot",
    {
      title: "Get drug shortage overview",
      description:
        "Retrieve the latest available weekly drug shortage snapshot and its aggregate statistics. Takes no parameters: it always reads the newest valid weekly snapshot, and its comparison is always that snapshot versus the immediately previous weekly snapshot, matched by event_id — there is no way to select a different date or snapshot pair. Use when the user asks how many drugs are reported in shortage, wants an overall shortage overview, requests weekly totals, or asks what changed since the previous snapshot. Returns totals (event_count; openFDA total_records, by_status counts, and presentation_count; ASHP active_count; method_line and notes explaining the two counting grains), headline_change, and change: previous_date, counts (newly_observed, status_changes, updated, resolved, removed, uncertain), capped example lists (up to 10 each) of newly observed, resolved, and removed records, methodology, and limitations. Also carries snapshot_date, sources, a stale flag, and an Evidence Record (evidence) — cite these fields. Newly observed means present in this snapshot and absent from the previous one, not necessarily newly reported; removed means no longer present, not necessarily resolved. Does not return the complete dataset or establish real-world medication availability.",
      inputSchema: {},
      outputSchema: snapshotOutputSchema.shape,
      annotations: READ_ONLY,
      _meta: {
        "openai/toolInvocation/invoking": "Checking the snapshot",
        "openai/toolInvocation/invoked": "Weekly totals ready",
      },
    },
    async () => {
      const r = getShortageSnapshot();
      return {
        content: [{ type: "text" as const, text: r.text }],
        structuredContent: r.structured,
        ...(r.isError ? { isError: true } : {}),
      };
    }
  );

  // 4 — Render the card (presentation ONLY: owns the template) --------
  // v1.2.1: the server re-serves the validated record from the
  // snapshot instead of trusting the model's copy of the data. The
  // model reconstructs tool arguments and can drop nested fields
  // (seen live Nov 22: a drug shortage card rendered "not listed" for
  // presentations/dates while its own Evidence section showed them).
  // Re-serving the already-validated snapshot record is not a new
  // lookup — no additional retrieval, no inference, no new claims.
  registerAppTool(
    server,
    "render_shortage_widget",
    {
      title: "Display drug shortage card",
      description:
        "Display drug shortage information as an interactive card. Presentation only: call a data tool first (search_shortages, get_drug_shortage_record, or get_shortage_snapshot), then call this when a visual card would materially improve readability. Parameters by kind: kind='drug' — pass event_id (preferred), the record's event_id from a data tool's results or its evidence.source_record.event_id; the data parameter is a fallback the server uses only to extract that event_id. kind='snapshot' or kind='changes' — no further arguments are needed; event_id and data are ignored. The server always serves the card's data directly from the current snapshot itself: for kind='drug' it looks the record up by event_id, and for snapshot/changes it recomputes the weekly overview. It never renders model-copied data, performs no name search, infers no shortage status, and introduces no data beyond the snapshot record it serves. Returns a short confirmation line plus the served record's Evidence Record attestation as text, and structuredContent {kind, data} carrying the served record for the card UI — relay the attestation when citing the card. Returns an error if kind='drug' is called without an event_id or with an event_id that is not in the current snapshot.",
      inputSchema: z.object({
        kind: z
          .enum(["drug", "snapshot", "changes"])
          .describe("What to display: 'drug' (one drug shortage record), 'snapshot' (weekly overview totals), or 'changes' (latest-vs-previous snapshot comparison)."),
        event_id: z
          .string()
          .optional()
          .describe("For kind 'drug' (preferred): the record's event_id from a data tool's results or its evidence.source_record.event_id. The server looks the record up in the current snapshot and serves the full validated record. Ignored for kind 'snapshot' and 'changes'."),
        data: z
          .looseObject({})
          .optional()
          .describe("Fallback only, for kind 'drug': the structuredContent returned by a data tool (search_shortages, get_drug_shortage_record, or get_shortage_snapshot). The server reads only the event_id from it (data.event.event_id, data.event_id, or data.evidence.source_record.event_id) and then serves the record from the snapshot; copied data is never rendered verbatim. Ignored for kind 'snapshot' and 'changes'."),
      }),
      outputSchema: z.object({
        kind: z.string(),
        data: z.looseObject({}),
      }),
      annotations: READ_ONLY,
      _meta: {
        ui: { resourceUri: WIDGET_URI },
        "openai/toolInvocation/invoking": "Showing the card",
        "openai/toolInvocation/invoked": "Card ready",
      },
    },
    async ({
      kind,
      event_id,
      data,
    }: {
      kind: "drug" | "snapshot" | "changes";
      event_id?: string;
      data?: Record<string, unknown>;
    }) => {
      // Resolve server-side from the snapshot; never trust a copied
      // data argument. The model's copy can drop nested fields, which
      // used to render a card with "not listed" rows.
      const dataRec = (data ?? {}) as Record<string, unknown>;
      let resolved: Record<string, unknown> | null = null;
      if (kind === "drug") {
        const eventObj =
          dataRec.event && typeof dataRec.event === "object"
            ? (dataRec.event as Record<string, unknown>)
            : null;
        const evRec =
          dataRec.evidence && typeof dataRec.evidence === "object"
            ? (dataRec.evidence as Record<string, unknown>)
            : null;
        const srcRec =
          evRec?.source_record && typeof evRec.source_record === "object"
            ? (evRec.source_record as Record<string, unknown>)
            : null;
        const id =
          (typeof event_id === "string" && event_id.trim() ? event_id.trim() : "") ||
          (typeof eventObj?.event_id === "string" ? (eventObj.event_id as string) : "") ||
          (typeof dataRec.event_id === "string" ? (dataRec.event_id as string) : "") ||
          (typeof srcRec?.event_id === "string" ? (srcRec.event_id as string) : "");
        if (!id) {
          return {
            isError: true,
            content: [
              {
                type: "text" as const,
                text: "No record identifier was provided. Call a data tool first (search_shortages or get_drug_shortage_record) and pass the record's event_id from its evidence ('Record: <id>').",
              },
            ],
          };
        }
        const r = getDrugShortageById(id);
        if (!r.success || (r.structured as Record<string, unknown>).found !== true) {
          const snapDate =
            typeof (r.structured as Record<string, unknown>).snapshot_date === "string"
              ? ((r.structured as Record<string, unknown>).snapshot_date as string)
              : "the current snapshot";
          return {
            isError: true,
            content: [
              {
                type: "text" as const,
                text: `Record "${id}" is not in ${snapDate}. Call a data tool first and pass the event_id of a record in the current snapshot.`,
              },
            ],
          };
        }
        resolved = r.structured as Record<string, unknown>;
      } else {
        // Snapshot overview and change comparison: recompute from the
        // snapshot in exactly the shape getShortageSnapshot returns
        // (its `change` carries the ChangesView payload).
        const r = getShortageSnapshot();
        if (!r.success) {
          return {
            isError: true,
            content: [
              {
                type: "text" as const,
                text: "The shortage snapshot isn't available right now — the snapshot files could not be read. Nothing was looked up. Try again in a bit.",
              },
            ],
          };
        }
        resolved = r.structured as Record<string, unknown>;
      }
      // Presentation-only, but the card still shows the evidence: pass
      // the re-served record's attestation statement through into the text.
      const ev = resolved.evidence;
      const evText =
        ev && typeof ev === "object"
          ? `\n\n${attestationStatement(ev as unknown as EvidenceRecord)}`
          : "";
      return {
        content: [
          {
            type: "text" as const,
            text: `Showing the ${kind === "drug" ? "drug shortage record" : kind === "snapshot" ? "shortage overview" : "shortage changes"} card.${evText}`,
          },
        ],
        structuredContent: { kind, data: resolved },
      };
    }
  );

  // 5 — Assess product exposure (Pearls Evolution, data tool: NO template)
  server.registerTool(
    "assess_product_exposure",
    {
      title: "Assess product exposure",
      description:
        "Compare an organization's supplied drug product list against the latest weekly drug shortage snapshot and return evidence-linked exposure findings. Supply either products (array of {name (required), ndc, manufacturer, strength, dosage_form, inventory_quantity, open_purchase_orders}) or csv (a CSV string with a header row; recognized columns: product name, NDC, manufacturer, strength, dosage form, inventory quantity, open purchase orders). Matching follows a five-level hierarchy, strongest first: (1) exact identifier match on NDC; (2) exact product and presentation match on name, strength, and dosage form; (3) manufacturer and product match; (4) ingredient, strength, and dosage-form match; (5) possible match requiring human review. Levels are not equivalent — a drug can be reported in one presentation and not another. Each finding carries the supplied product, match level and matching method, the matched shortage record (generic name, presentation, package NDC, company, status, source dates), source, retrieval date, snapshot id and date, and a review status: potential_match, review_required, identifier_conflict (the supplied NDC matches a record that disagrees with the supplied catalog information), or no_match_identified. A potential match identifies documented overlap between the supplied list and this snapshot's records; it does not establish that the organization will run out of a medication. No match identified means no corresponding record was found in this snapshot; it does not establish product availability or absence of supply risk. FDA and ASHP counts are kept separate and never merged. This tool does not predict shortages and does not recommend purchasing. Research context, not clinical guidance. When EXA_API_KEY is configured, Level 5 and no-match findings also carry an advisory Exa Decisions name-identity proposal with a confidence score for the human reviewer; a proposal never changes a review status. Use generate_exposure_report to format these findings into a report.",
      inputSchema: z.object({
        products: z
          .array(productInputSchema)
          .optional()
          .describe("The organization's product list. Each product needs a name; ndc, manufacturer, strength, and dosage_form enable stronger match levels."),
        csv: z
          .string()
          .optional()
          .describe("Alternative input: the product list as a CSV string with a header row (product name, NDC, manufacturer, strength, dosage form, inventory quantity, open purchase orders)."),
      }),
      outputSchema: assessOutputSchema.shape,
      annotations: READ_ONLY,
      _meta: {
        "openai/toolInvocation/invoking": "Checking the snapshot",
        "openai/toolInvocation/invoked": "Exposure assessment ready",
      },
    },
    async ({ products, csv }: { products?: Array<Record<string, unknown>>; csv?: string }) => {
      const list: Array<Record<string, unknown>> = [...(products || [])];
      let csvErrors: string[] = [];
      if (typeof csv === "string" && csv.trim().length > 0) {
        const parsed = parseProductsCsv(csv);
        csvErrors = parsed.errors;
        list.push(...(parsed.products as unknown as Array<Record<string, unknown>>));
      }
      if (list.length === 0) {
        const detail = csvErrors.length > 0 ? ` ${csvErrors.join(" ")}` : "";
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text: `No products were supplied to assess. Provide products (an array with at least a name per product) or csv (a CSV string with a product name column).${detail}`,
            },
          ],
        };
      }
      const r = await assessProductExposureWithExa(
        list as unknown as Parameters<typeof assessProductExposure>[0],
        csvErrors
      );
      return {
        content: [{ type: "text" as const, text: r.text }],
        structuredContent: r.structured,
        ...(r.isError ? { isError: true } : {}),
      };
    }
  );

  // 6 — Generate exposure report (Pearls Evolution, data tool: NO template)
  server.registerTool(
    "generate_exposure_report",
    {
      title: "Generate exposure report",
      description:
        "Format findings from assess_product_exposure into a Pearls Evolution Exposure Report: products reviewed, potential matches, findings requiring investigation, identifier conflicts, no-match findings, and the per-product findings with their evidence (matched record, source, retrieval date, snapshot). Parameter: findings (required) — the findings array returned by assess_product_exposure; organization (optional) — a label for the report header. The report identifies potential exposure from documented information in the Pearls weekly snapshot. It does not predict shortages and does not recommend purchasing. No match identified does not establish product availability or absence of supply risk. This tool formats supplied findings; it does not re-run matching — call assess_product_exposure first, and re-run it when a newer snapshot lands. Research context, not clinical guidance.",
      inputSchema: z.object({
        findings: z
          .array(z.looseObject({}))
          .describe("The findings array returned by assess_product_exposure (structuredContent.findings). Each finding must carry product.name and review_status."),
        organization: z
          .string()
          .optional()
          .describe("Optional organization label for the report header."),
      }),
      outputSchema: reportOutputSchema.shape,
      annotations: READ_ONLY,
      _meta: {
        "openai/toolInvocation/invoking": "Building the report",
        "openai/toolInvocation/invoked": "Exposure report ready",
      },
    },
    async ({ findings, organization }: { findings: unknown[]; organization?: string }) => {
      const r = generateExposureReport(findings, organization);
      return {
        content: [{ type: "text" as const, text: r.text }],
        structuredContent: r.structured,
        ...(r.isError ? { isError: true } : {}),
      };
    }
  );

  return server;
}

// --- HTTP layer: stateless Streamable HTTP -------------------------------
const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => res.json({ ok: true, app: "pearls", version: "1.2.3" }));

// OpenAI plugin-directory domain verification. The portal fetches this exact
// token as plain text to prove control of the MCP hostname. Public by design.
// If the portal ever issues a new token, update the literal and redeploy.
app.get("/.well-known/openai-apps-challenge", (_req, res) => {
  res.type("text/plain").send("2p78OFk788ZxP_cBwnE1Yssa98KJzHf-tr0xOEtyeAY");
});

app.post("/mcp", async (req, res) => {
  const server = createServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on("close", () => {
    transport.close().catch(() => {});
    server.close().catch(() => {});
  });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error("MCP error:", err);
    if (!res.headersSent) res.status(500).json({ error: "MCP server error" });
  }
});

app.get("/mcp", (_req, res) => res.status(405).json({ error: "Use POST /mcp" }));
app.delete("/mcp", (_req, res) => res.status(405).json({ error: "Use POST /mcp" }));

const PORT = Number(process.env.PORT || 8787);
app.listen(PORT, () => {
  console.log(`Pearls ShortageSignal (MCP) listening on http://localhost:${PORT}/mcp`);
  console.log(`Health: http://localhost:${PORT}/health`);
  if (!existsSync(COMPONENT_PATH)) {
    console.log("Note: web/dist/component.js not built yet — the widget resource will fail until `npm run build:web` runs. Data tools are unaffected.");
  }
});
