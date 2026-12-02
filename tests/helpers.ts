/**
 * Shared test harness: boots the Pearls server on a test port and
 * connects an MCP client over Streamable HTTP — the same transport
 * Claude uses (headless, no UI), and the same endpoint ChatGPT uses.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

export const PLUGIN_ROOT = new URL("..", import.meta.url).pathname;

export async function waitForHealth(port: number, tries = 40): Promise<void> {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(`http://localhost:${port}/health`);
      if (r.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`server on port ${port} did not become healthy`);
}

export async function startServer(
  port: number,
  env: Record<string, string> = {}
): Promise<ChildProcess> {
  // Test traffic must never pollute the production GA-01 metering log:
  // route the query log to a temp file unless the caller overrides it.
  const testEnv: Record<string, string> = {
    PEARLS_QUERY_LOG: join(tmpdir(), `pearls-test-query-log-${port}.jsonl`),
    ...env,
  };
  const proc = spawn("node", ["dist/server.js"], {
    cwd: PLUGIN_ROOT,
    env: { ...process.env, PORT: String(port), ...testEnv },
    stdio: ["ignore", "pipe", "pipe"],
  });
  proc.stdout?.on("data", (d) => process.stderr.write(`[server:${port}] ${d}`));
  proc.stderr?.on("data", (d) => process.stderr.write(`[server:${port} err] ${d}`));
  await waitForHealth(port);
  return proc;
}

export async function createClient(port: number): Promise<Client> {
  const client = new Client({ name: "pearls-tests", version: "1.0.0" }, { capabilities: {} });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`http://localhost:${port}/mcp`))
  );
  return client;
}

export async function stopServer(proc: ChildProcess): Promise<void> {
  proc.kill("SIGTERM");
  await new Promise((r) => setTimeout(r, 500));
  if (!proc.killed) proc.kill("SIGKILL");
}

/** Call a tool and return the parsed structuredContent + text. */
export async function callTool(
  client: Client,
  name: string,
  args: Record<string, unknown>
): Promise<{ structured: Record<string, unknown>; text: string; isError?: boolean }> {
  const result = await client.callTool({ name, arguments: args });
  const text = ((result.content as Array<{ text?: string }>) || [])
    .map((c) => c.text || "")
    .join("");
  return {
    structured: (result.structuredContent as Record<string, unknown>) || {},
    text,
    isError: result.isError,
  };
}

// --- Tiny assertion framework ---

export let passed = 0;
export let failed = 0;
const failures: string[] = [];

export function check(name: string, cond: boolean, detail = ""): void {
  if (cond) {
    passed++;
    console.log(`  PASS ${name}`);
  } else {
    failed++;
    failures.push(name);
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

export function summary(suite: string): void {
  console.log(`\n${suite}: ${passed} passed, ${failed} failed`);
  if (failures.length > 0) {
    console.log("Failures:");
    for (const f of failures) console.log(`  - ${f}`);
  }
  if (failed > 0) process.exitCode = 1;
}
