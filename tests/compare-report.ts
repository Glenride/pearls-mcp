/**
 * Pearls weekly change report (v1.2).
 *
 * Prints the diff between the two latest dated snapshot dirs, by
 * event_id — NEVER the precomputed `deltas_vs_prior` in
 * weekly_snapshot.json (every file still lists prior_snapshot_date
 * 2026-11-02 and no such dir exists). Used by the Monday digest cron
 * (Step 5c) to fill the three weekly-reporting sections:
 *   (a) newly identified shortages
 *   (b) changes to existing records, including presentation-level changes
 *   (c) confirmed resolved vs no-longer-present (two separate lists)
 *
 * Run from the VM home directory:
 *   cd ~/workspace/your_files/pearls-plugin && npx tsx tests/compare-report.ts
 * Reads PEARLS_SNAPSHOTS_DIR or the default VM snapshots dir. Prints
 * to stdout, exit 0 even when comparison is unavailable (single
 * snapshot). Writes nothing; never touches the query log.
 */
import { compareLatest } from "../src/comparison.js";

function main() {
  const r = compareLatest();
  if (!r) {
    console.log("Change comparison unavailable — no prior snapshot to compare against.");
    return;
  }
  console.log(`Pearls weekly change report — ${r.current_date} vs ${r.previous_date}`);
  console.log(`Headline: ${r.headline_change}`);
  console.log(`Method: ${r.methodology}`);
  console.log("");
  console.log(`(a) Newly identified shortages (${r.counts.newly_observed}):`);
  if (r.newly_observed.length === 0) console.log("  None.");
  for (const e of r.newly_observed) {
    console.log(`  - ${e.generic_name} (${e.event_id})`);
  }
  console.log("");
  console.log(`(b) Changes to existing records (${r.counts.updated} updated, ${r.counts.status_changes} status changes):`);
  if (r.status_changes.length > 0) {
    console.log("  Status changes:");
    for (const s of r.status_changes) {
      console.log(`  - ${s.generic_name}: ${s.from_status} → ${s.to_status}`);
    }
  }
  if (r.updated.length === 0) console.log("  None.");
  for (const u of r.updated) {
    console.log(`  - ${u.generic_name}: ${u.changes.join("; ")}`);
  }
  console.log("");
  console.log(`(c) Confirmed resolved (${r.counts.resolved}):`);
  if (r.resolved.length === 0) console.log("  None.");
  for (const e of r.resolved) {
    console.log(`  - ${e.generic_name} (${e.event_id})`);
  }
  console.log(`No longer present (${r.counts.removed}) — NOT confirmed resolved:`);
  if (r.removed.length === 0) console.log("  None.");
  for (const e of r.removed) {
    console.log(`  - ${e.generic_name} (${e.event_id})`);
  }
  if (r.uncertain.length > 0) {
    console.log("");
    console.log(`Uncertain re-identifications (${r.counts.uncertain}):`);
    for (const u of r.uncertain) console.log(`  - ${u.note}`);
  }
  console.log("");
  console.log("Limitations:");
  for (const l of r.limitations) console.log(`  - ${l}`);
}

main();
