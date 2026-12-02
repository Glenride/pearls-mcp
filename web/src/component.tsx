/**
 * Pearls | ShortageSignal — inline card (Phase 6, plan §21).
 *
 * MCP Apps UI component. Renders ONLY validated data supplied by the
 * server through the render tool — never fetches, never calls data
 * tools itself, no credentials, no window.openai. The MCP Apps bridge
 * (ui/* JSON-RPC over postMessage) delivers the tool result.
 *
 * Design: deep navy + graphite, muted teal accent, system fonts,
 * accessible contrast. One card, no deep navigation, no nested
 * scrolling, max two actions.
 */

import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@modelcontextprotocol/ext-apps";

const NAVY = "#16233d";
const GRAPHITE = "#334155";
const MUTED = "#64748b";
const TEAL = "#0f766e";
const BORDER = "#e2e8f0";
const SURFACE = "#f8fafc";

type Rec = Record<string, unknown>;

const asStr = (v: unknown): string => (typeof v === "string" ? v : "");
const asNum = (v: unknown): number | null => (typeof v === "number" ? v : null);
const asRec = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});
const asArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function statusLabel(status: string): string {
  return (
    {
      currently_in_shortage: "Currently in shortage",
      to_be_discontinued: "To be discontinued",
      resolved: "Resolved",
    }[status] || status
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        fontFamily:
          "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
        color: GRAPHITE,
        background: "#ffffff",
        border: `1px solid ${BORDER}`,
        borderRadius: 12,
        padding: 16,
        maxWidth: 560,
        lineHeight: 1.45,
      }}
    >
      {children}
    </div>
  );
}

function Title({ children }: { children: React.ReactNode }) {
  return <h2 style={{ margin: "0 0 4px", fontSize: 17, color: NAVY }}>{children}</h2>;
}

function Footer({ payload }: { payload: Rec }) {
  const date = asStr(payload.snapshot_date);
  const sources = asArr(payload.sources)
    .map((s) => asStr(asRec(s).source_name))
    .filter(Boolean)
    .join(" + ");
  return (
    <div style={{ marginTop: 12, paddingTop: 10, borderTop: `1px solid ${BORDER}`, fontSize: 12, color: MUTED }}>
      {date ? <div>Snapshot {date}</div> : null}
      {sources ? <div>Sources: {sources}</div> : null}
      <div>Research context, not clinical guidance.</div>
    </div>
  );
}

/** Evidence section (v1.1, ATTESTATION.md): the source, the source
 *  record link, the source dates, when Pearls verified it, and what
 *  was — and was not — verified. Renders from payload.evidence only;
 *  nothing here is fetched or inferred. */
function EvidenceSection({ evidence }: { evidence: Rec }) {
  if (!evidence || typeof evidence !== "object") return null;
  const record = asRec(evidence.source_record);
  const sourceDate = asRec(evidence.source_date);
  const captured = asRec(evidence.captured);
  const verification = asRec(evidence.verification);
  const url = asStr(record.source_url) || asStr(asArr(record.source_urls)[0]);
  const verified = asStr(captured.verified_at);
  let verifiedLabel = verified;
  try {
    const d = new Date(verified);
    if (!Number.isNaN(d.getTime())) {
      verifiedLabel = d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      });
    }
  } catch {
    // keep the raw timestamp
  }
  const dates: string[] = [];
  if (asStr(sourceDate.first_reported)) dates.push(`Reported ${asStr(sourceDate.first_reported)}`);
  if (asStr(sourceDate.last_updated)) dates.push(`Last updated ${asStr(sourceDate.last_updated)}`);
  const checked = asArr(verification.checked).map((c) => asStr(c)).filter(Boolean);
  const notVerified = asArr(verification.not_verified).map((c) => asStr(c)).filter(Boolean);
  return (
    <div style={{ marginTop: 12, paddingTop: 10, borderTop: `1px solid ${BORDER}` }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: NAVY, marginBottom: 4 }}>Evidence</div>
      <div style={{ fontSize: 12, color: MUTED }}>
        <div>
          Source: {asStr(evidence.source)}
          {url ? (
            <>
              {" · "}
              <a href={url} target="_blank" rel="noopener noreferrer" style={{ color: TEAL }}>
                View source record
              </a>
            </>
          ) : null}
        </div>
        {asStr(record.event_id) ? <div>Record: {asStr(record.event_id)}</div> : null}
        {dates.length > 0 ? <div>{dates.join(" · ")}</div> : null}
        {verified ? <div>Verified by Pearls {verifiedLabel}</div> : null}
        {checked.length > 0 ? <div>Checked: {checked.join("; ")}.</div> : null}
        {notVerified.length > 0 ? <div>Not verified: {notVerified.join("; ")}.</div> : null}
      </div>
    </div>
  );
}

function Actions({ onConfirm }: { onConfirm: (ok: boolean) => void }) {
  const [confirmed, setConfirmed] = useState<boolean | null>(null);
  return (
    <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap", alignItems: "center" }}>
      <a
        href="https://pearls.dvaughnhouse.com"
        target="_blank"
        rel="noopener noreferrer"
        style={{
          background: TEAL,
          color: "#ffffff",
          padding: "8px 14px",
          borderRadius: 8,
          textDecoration: "none",
          fontSize: 14,
          fontWeight: 600,
        }}
      >
        Open the full analysis
      </a>
      {confirmed === null ? (
        <span style={{ fontSize: 13, color: MUTED }}>
          Did I get that right?{" "}
          <button
            type="button"
            onClick={() => {
              setConfirmed(true);
              onConfirm(true);
            }}
            style={{ border: `1px solid ${BORDER}`, background: SURFACE, borderRadius: 6, padding: "4px 10px", cursor: "pointer", fontSize: 13 }}
          >
            Yes, that's right
          </button>{" "}
          <button
            type="button"
            onClick={() => {
              setConfirmed(false);
              onConfirm(false);
            }}
            style={{ border: `1px solid ${BORDER}`, background: SURFACE, borderRadius: 6, padding: "4px 10px", cursor: "pointer", fontSize: 13 }}
          >
            Not quite
          </button>
        </span>
      ) : (
        <span style={{ fontSize: 13, color: confirmed ? TEAL : MUTED }}>
          {confirmed ? "Thanks — noted as correct." : "Thanks — tell me what needs correcting."}
        </span>
      )}
    </div>
  );
}

function DrugView({ payload, actions }: { payload: Rec; actions?: React.ReactNode }) {
  const event = asRec(payload.event);
  // Ambiguous first: the ambiguous payload also carries found: false,
  // so the not-found branch below must not swallow it.
  if (payload.ambiguous === true) {
    const candidates = asArr(payload.candidates);
    return (
      <Card>
        <Title>Which record did you mean?</Title>
        <ul style={{ margin: "8px 0", paddingLeft: 18 }}>
          {candidates.map((c, i) => {
            const r = asRec(c);
            return (
              <li key={i}>
                {asStr(r.generic_name)} ({asStr(r.dosage_form) || "form not listed"}) —{" "}
                {statusLabel(asStr(r.status))}
              </li>
            );
          })}
        </ul>
        <EvidenceSection evidence={asRec(payload.evidence)} />
        <Footer payload={payload} />
        {actions}
      </Card>
    );
  }
  if (payload.found === false) {
    return (
      <Card>
        <Title>{asStr(payload.generic_name) || asStr(payload.query)}</Title>
        <p style={{ margin: "4px 0" }}>Not in this snapshot.</p>
        <p style={{ margin: "4px 0", color: MUTED, fontSize: 13 }}>
          That does not mean the drug is not in shortage — this snapshot covers the drugs in the
          weekly GA-01 pull only.
        </p>
        <EvidenceSection evidence={asRec(payload.evidence)} />
        <Footer payload={payload} />
        {actions}
      </Card>
    );
  }
  // Guard (v1.2.1): the server always re-serves the full record, so
  // a found payload with no event is a broken payload, not a drug
  // with missing fields. Never render "not listed" rows for it.
  if (!asStr(event.event_id) && !asStr(event.generic_name)) {
    return (
      <Card>
        <Title>Shortage data unavailable</Title>
        <p style={{ margin: "4px 0" }}>The card could not load this record.</p>
        <EvidenceSection evidence={asRec(payload.evidence)} />
        <Footer payload={payload} />
        {actions}
      </Card>
    );
  }
  return (
    <Card>
      <Title>{asStr(event.generic_name)}</Title>
      <p style={{ margin: "4px 0", fontSize: 15 }}>
        <strong style={{ color: NAVY }}>{statusLabel(asStr(event.status))}</strong>
        {event.dosage_form ? ` · ${asStr(event.dosage_form)}` : ""}
      </p>
      <dl style={{ margin: "8px 0", fontSize: 13, display: "grid", gridTemplateColumns: "auto 1fr", gap: "2px 12px" }}>
        <dt style={{ color: MUTED }}>Presentations</dt>
        <dd style={{ margin: 0 }}>{asNum(event.presentation_count) ?? "not listed"}</dd>
        <dt style={{ color: MUTED }}>First posted</dt>
        <dd style={{ margin: 0 }}>{asStr(event.first_posted_date) || "not listed"}</dd>
        <dt style={{ color: MUTED }}>Last update</dt>
        <dd style={{ margin: 0 }}>{asStr(event.last_update_date) || "not listed"}</dd>
        {event.resolved_date ? (
          <>
            <dt style={{ color: MUTED }}>Resolved</dt>
            <dd style={{ margin: 0 }}>{asStr(event.resolved_date)}</dd>
          </>
        ) : null}
      </dl>
      {event.shortage_reason ? (
        <p style={{ margin: "4px 0", fontSize: 13 }}>Reason (as reported): {asStr(event.shortage_reason)}</p>
      ) : null}
      <EvidenceSection evidence={asRec(payload.evidence)} />
      <Footer payload={payload} />
        {actions}
    </Card>
  );
}

function SearchView({ payload, actions }: { payload: Rec; actions?: React.ReactNode }) {
  const results = asArr(payload.results);
  return (
    <Card>
      <Title>
        {asNum(payload.total_matching) ?? results.length} matching shortage event
        {(asNum(payload.total_matching) ?? results.length) === 1 ? "" : "s"}
      </Title>
      <ul style={{ margin: "8px 0", paddingLeft: 18, fontSize: 14 }}>
        {results.map((r, i) => {
          const e = asRec(r);
          return (
            <li key={i}>
              {asStr(e.generic_name)} — {statusLabel(asStr(e.status))}
              {asNum(e.presentation_count) !== null ? ` · ${asNum(e.presentation_count)} presentations` : ""}
            </li>
          );
        })}
      </ul>
      {asNum(payload.total_matching) !== null &&
      asNum(payload.count) !== null &&
      (asNum(payload.total_matching) as number) > (asNum(payload.count) as number) ? (
        <p style={{ fontSize: 13, color: MUTED }}>
          Showing {asNum(payload.count)} of {asNum(payload.total_matching)} matching — the full list is
          in the Pearls Digest.
        </p>
      ) : null}
      <EvidenceSection evidence={asRec(payload.evidence)} />
      <Footer payload={payload} />
        {actions}
    </Card>
  );
}

function SnapshotView({ payload, actions }: { payload: Rec; actions?: React.ReactNode }) {
  const totals = asRec(payload.totals);
  const fda = asRec(totals.fda);
  const byStatus = asRec(fda.by_status);
  const change = asRec(payload.change);
  const counts = asRec(change.counts);
  return (
    <Card>
      <Title>Weekly shortage totals</Title>
      <p style={{ margin: "4px 0", fontSize: 15 }}>
        <strong style={{ color: NAVY }}>{asNum(totals.event_count) ?? "?"} events</strong> in this
        snapshot
      </p>
      <ul style={{ margin: "8px 0", paddingLeft: 18, fontSize: 14 }}>
        <li>Currently in shortage: {asNum(byStatus.currently_in_shortage) ?? "?"}</li>
        <li>To be discontinued: {asNum(byStatus.to_be_discontinued) ?? "?"}</li>
        <li>Resolved: {asNum(byStatus.resolved) ?? "?"}</li>
      </ul>
      {change.previous_date ? (
        <p style={{ margin: "4px 0", fontSize: 13 }}>
          Since {asStr(change.previous_date)}: {asNum(counts.newly_observed) ?? 0} newly observed,{" "}
          {asNum(counts.resolved) ?? 0} resolved, {asNum(counts.removed) ?? 0} no longer present.
        </p>
      ) : (
        <p style={{ margin: "4px 0", fontSize: 13, color: MUTED }}>
          Change comparison unavailable — no prior snapshot to compare against.
        </p>
      )}
      {asStr(totals.method_line) ? (
        <p style={{ margin: "4px 0", fontSize: 12, color: MUTED }}>{asStr(totals.method_line)}</p>
      ) : null}
      <EvidenceSection evidence={asRec(payload.evidence)} />
      <Footer payload={payload} />
        {actions}
    </Card>
  );
}

function ChangesView({ payload, actions }: { payload: Rec; actions?: React.ReactNode }) {
  const change = asRec(payload.change);
  const counts = asRec(change.counts);
  const newly = asArr(change.newly_observed);
  const resolved = asArr(change.resolved);
  const removed = asArr(change.removed);
  const updated = asArr(change.updated);
  return (
    <Card>
      <Title>What changed since {asStr(change.previous_date)}</Title>
      <ul style={{ margin: "8px 0", paddingLeft: 18, fontSize: 14 }}>
        <li>{asNum(counts.newly_observed) ?? 0} newly observed in this snapshot</li>
        <li>{asNum(counts.status_changes) ?? 0} status changes</li>
        <li>{asNum(counts.updated) ?? 0} updated</li>
        <li>{asNum(counts.resolved) ?? 0} resolved</li>
        <li>{asNum(counts.removed) ?? 0} no longer present in the current dataset</li>
      </ul>
      {newly.length > 0 ? (
        <p style={{ margin: "4px 0", fontSize: 13 }}>
          Newly observed: {newly.map((n) => asStr(asRec(n).generic_name)).join(", ")}.
        </p>
      ) : null}
      {updated.length > 0 ? (
        <div style={{ margin: "8px 0" }}>
          <p style={{ margin: "4px 0", fontSize: 13, fontWeight: 600 }}>
            Updated records ({updated.length}):
          </p>
          <ul style={{ margin: "4px 0", paddingLeft: 18, fontSize: 13 }}>
            {updated.map((u) => {
              const rec = asRec(u);
              const changes = asArr(rec.changes).map((c) => asStr(c)).filter(Boolean);
              return (
                <li key={asStr(rec.event_id) || asStr(rec.generic_name)}>
                  {asStr(rec.generic_name)}
                  {changes.length > 0 ? ` — ${changes.join("; ")}` : ""}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      {resolved.length > 0 ? (
        <p style={{ margin: "4px 0", fontSize: 13 }}>
          Resolved: {resolved.map((n) => asStr(asRec(n).generic_name)).join(", ")}.
        </p>
      ) : null}
      {removed.length > 0 ? (
        <div>
          <p style={{ margin: "4px 0", fontSize: 13 }}>
            No longer present: {removed.map((n) => asStr(asRec(n).generic_name)).join(", ")}.
          </p>
          <p style={{ margin: "4px 0", fontSize: 12, color: MUTED }}>
            These records are no longer present in the current dataset — not confirmed resolved.
            Resolved requires source data saying resolved.
          </p>
        </div>
      ) : null}
      <EvidenceSection evidence={asRec(payload.evidence)} />
      <Footer payload={payload} />
        {actions}
    </Card>
  );
}

function Widget() {
  const [render, setRender] = useState<{ kind: string; payload: Rec } | null>(null);
  const [app] = useState(() => new App({ name: "Pearls ShortageSignal", version: "1.2.2" }));

  useEffect(() => {
    app.ontoolresult = (result) => {
      const sc = asRec((result as Rec).structuredContent);
      // The render tool returns { kind, data }; a data-tool result
      // arrives with kind "shortage_*". Normalize both.
      if (sc.data && typeof sc.data === "object") {
        setRender({ kind: asStr(sc.kind) || "snapshot", payload: asRec(sc.data) });
      } else {
        setRender({ kind: asStr(sc.kind), payload: sc });
      }
    };
    app.ontoolinput = (params) => {
      const args = asRec((params as Rec).arguments);
      if (args.data && typeof args.data === "object") {
        setRender({ kind: asStr(args.kind) || "snapshot", payload: asRec(args.data) });
      }
    };
    app.connect().catch(() => {
      // Host bridge unavailable (e.g. previewed outside ChatGPT) —
      // the card stays empty; the text answer still works.
    });
  }, [app]);

  const confirm = (ok: boolean) => {
    app
      .updateModelContext({
        modelContent: ok
          ? "The user confirmed the shortage card is correct."
          : "The user said the shortage card is not quite right — ask what needs correcting.",
        privateContent: { confirmed: ok },
      })
      .catch(() => {});
  };

  if (!render) {
    return (
      <Card>
        <p style={{ margin: 0, color: MUTED, fontSize: 14 }}>Loading shortage data…</p>
      </Card>
    );
  }
  const { kind, payload } = render;
  const actions = <Actions onConfirm={confirm} />;
  if (kind === "drug") {
    return <DrugView payload={payload} actions={actions} />;
  }
  if (kind === "changes") {
    return <ChangesView payload={payload} actions={actions} />;
  }
  if (payload.kind === "shortage_search" || (kind === "snapshot" && payload.results)) {
    return <SearchView payload={payload} actions={actions} />;
  }
  return <SnapshotView payload={payload} actions={actions} />;
}

export { DrugView, SearchView, SnapshotView, ChangesView };
export type { Rec };

if (typeof document !== "undefined" && document.getElementById("root")) {
  createRoot(document.getElementById("root") as HTMLElement).render(<Widget />);
}
