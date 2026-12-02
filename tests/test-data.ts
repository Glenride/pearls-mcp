/**
 * §22A (continued) — data failure-path tests: missing snapshot,
 * malformed data, unexpected status values, missing prior snapshot,
 * snapshot fallback, stale snapshot. Each runs against a synthetic
 * snapshots dir via PEARLS_SNAPSHOTS_DIR.
 *
 * Run: npx tsx tests/test-data.ts
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { callTool, check, createClient, startServer, stopServer, summary } from "./helpers.js";

const TMP = "/tmp/pearls-test-snapshots";
const PORT = 8793;

function weekly(date: string, events: unknown[]) {
  return {
    asset_id: "GA-01",
    snapshot_date: date,
    prior_snapshot_date: "2026-11-02",
    sources: [
      {
        source_id: "openfda_shortages",
        source_name: "openFDA Drug Shortages API",
        total_records: 10,
        by_status: { currently_in_shortage: 1, to_be_discontinued: 0, resolved: 0 },
        event_count: events.length,
        presentation_count: 10,
        count_method: "test",
      },
    ],
    notes: "test snapshot",
  };
}

function event(id: string, name: string, status = "currently_in_shortage") {
  return {
    event_id: id,
    generic_name: name,
    dosage_form: "Injection",
    status,
    presentation_count: 1,
    first_posted_date: "2024-01-01",
    last_update_date: "2026-11-20",
    source_id: "openfda_shortages",
  };
}

function writeDir(dir: string, date: string, events: unknown[], weeklyObj: unknown = null) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "weekly_snapshot.json"), JSON.stringify(weeklyObj ?? weekly(date, events)));
  writeFileSync(join(dir, "shortage_events.json"), JSON.stringify(events));
}

async function main() {
  console.log("== §22A failure-path tests ==");
  rmSync(TMP, { recursive: true, force: true });

  // 1. Missing snapshot (empty dir)
  mkdirSync(join(TMP, "empty"), { recursive: true });
  {
    const server = await startServer(PORT, { PEARLS_SNAPSHOTS_DIR: join(TMP, "empty") });
    const client = await createClient(PORT);
    try {
      const r = await callTool(client, "search_shortages", { query: "a" });
      check("D1 missing snapshot → clear error, isError", r.isError === true && r.text.includes("isn't available"));
    } finally {
      await client.close();
      await stopServer(server);
    }
  }

  // 2. Malformed JSON
  {
    const dir = join(TMP, "malformed", "2026-11-21");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "weekly_snapshot.json"), "{not json");
    writeFileSync(join(dir, "shortage_events.json"), "[]");
    const server = await startServer(PORT, { PEARLS_SNAPSHOTS_DIR: join(TMP, "malformed") });
    const client = await createClient(PORT);
    try {
      const r = await callTool(client, "get_shortage_snapshot", {});
      check("D2 malformed snapshot → clear error, isError", r.isError === true && r.text.includes("isn't available"));
    } finally {
      await client.close();
      await stopServer(server);
    }
  }

  // 3. Unexpected status value → snapshot rejected
  {
    const dir = join(TMP, "badstatus", "2026-11-21");
    writeDir(dir, "2026-11-21", [event("GA01-x", "Drug X", "mystery_status")]);
    const server = await startServer(PORT, { PEARLS_SNAPSHOTS_DIR: join(TMP, "badstatus") });
    const client = await createClient(PORT);
    try {
      const r = await callTool(client, "search_shortages", { query: "Drug" });
      check("D3 unexpected status → snapshot rejected with error", r.isError === true);
    } finally {
      await client.close();
      await stopServer(server);
    }
  }

  // 4. Missing prior snapshot (single dated dir) → snapshot works, comparison unavailable
  {
    const dir = join(TMP, "single", "2026-11-21");
    writeDir(dir, "2026-11-21", [event("GA01-x", "Drug X")]);
    const server = await startServer(PORT, { PEARLS_SNAPSHOTS_DIR: join(TMP, "single") });
    const client = await createClient(PORT);
    try {
      const r = await callTool(client, "get_shortage_snapshot", {});
      check("D4 single snapshot: totals work", r.structured.success === true && (r.structured.totals as { event_count?: number })?.event_count === 1);
      check("D4b single snapshot: comparison disclosed unavailable", (r.structured.change as unknown) === null && r.text.includes("Change comparison unavailable"));
    } finally {
      await client.close();
      await stopServer(server);
    }
  }

  // 5. Fallback: newest dir malformed, prior valid → serves prior with disclosure
  {
    const bad = join(TMP, "fallback", "2026-11-21");
    mkdirSync(bad, { recursive: true });
    writeFileSync(join(bad, "weekly_snapshot.json"), "{broken");
    writeFileSync(join(bad, "shortage_events.json"), "[]");
    writeDir(join(TMP, "fallback", "2026-11-17"), "2026-11-17", [event("GA01-x", "Drug X")]);
    const server = await startServer(PORT, { PEARLS_SNAPSHOTS_DIR: join(TMP, "fallback") });
    const client = await createClient(PORT);
    try {
      const r = await callTool(client, "search_shortages", { query: "Drug" });
      check("D5 fallback serves prior snapshot", r.structured.found === true && r.structured.snapshot_date === "2026-11-17");
      check("D5b fallback disclosed (fell_back_from)", r.structured.fell_back_from === "2026-11-21", String(r.structured.fell_back_from));
    } finally {
      await client.close();
      await stopServer(server);
    }
  }

  // 6. Stale snapshot (old date, no newer Monday data) → stale: true
  {
    const dir = join(TMP, "stale", "2026-11-07");
    writeDir(dir, "2026-11-07", [event("GA01-x", "Drug X")]);
    const server = await startServer(PORT, { PEARLS_SNAPSHOTS_DIR: join(TMP, "stale") });
    const client = await createClient(PORT);
    try {
      const r = await callTool(client, "get_shortage_snapshot", {});
      check("D6 stale snapshot flagged", r.structured.stale === true && r.text.includes("hasn't landed yet"));
    } finally {
      await client.close();
      await stopServer(server);
    }
  }

  rmSync(TMP, { recursive: true, force: true });
  summary("§22A failure-path tests");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
