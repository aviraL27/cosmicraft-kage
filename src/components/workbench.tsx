"use client";
import { useCallback, useEffect, useState } from "react";
import { Command } from "cmdk";
import { Zap, Activity, Check, RotateCcw, Download } from "lucide-react";
import type { PipelineSnapshot } from "@/lib/store";
import { Brand } from "./brand";
export async function request(path: string, body?: unknown) {
  const response = await fetch(
    "/api/" + path,
    body === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}
const options = {
  rename: "Renamed field",
  nest: "Nested object move",
  type_shift: "Type coercion",
  combo: "Enum / format shift",
};
const json = (v: unknown) => JSON.stringify(v, null, 2);
export function Workbench() {
  const [all, setAll] = useState<PipelineSnapshot[]>([]),
    [id, setId] = useState("stripe"),
    [preset, setPreset] = useState("rename");
  const [editRevision, setEditRevision] = useState(0);
  const [tab, setTab] = useState("Schema diff"),
    [selected, setSelected] = useState(""),
    [draft, setDraft] = useState<string | null>(null);
  const [palette, setPalette] = useState(false),
    [audit, setAudit] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const refresh = useCallback(
    async () => setAll(await request("pipelines")),
    [],
  );
  useEffect(() => {
    const load = () => refresh().catch((e) => setMessage(e.message));
    void load();
    const timer = setInterval(load, 1800);
    return () => clearInterval(timer);
  }, [refresh]);
  const p = all.find((v) => v.id === id),
    inc = p?.incident,
    event = p?.events.find((e) => e.id === selected) ?? p?.events[0],
    proof = inc?.proof.find((r) => r.id === event?.id);
  const passes = inc?.proof.filter((r) => !r.errors.length).length ?? 0;
  const verified =
    !!inc && passes === inc.proof.length && passes > 0 && draft === null;
  async function action(kind: string) {
    if (!p || busy) return;
    setBusy(true);
    setPalette(false);
    setMessage("");
    try {
      if (kind === "inject")
        await request("pipelines/" + p.id + "/inject", { preset });
      if (kind === "reset") await request("pipelines/" + p.id + "/reset", {});
      if (kind === "verify" && inc)
        await request("incidents/" + inc.id + "/diagnose", {
          patch: JSON.parse(draft ?? json(inc.patch)),
          revision: draft === null ? inc.revision : editRevision,
        });
      if (kind === "approve" && verified) {
        await request("incidents/" + inc.id + "/approve", {
          revision: inc.revision,
        });
        setMessage(passes + " events replayed and delivered.");
      }
      setDraft(null);
      await refresh();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((v) => !v);
        return;
      }
      if (e.key === "Escape") {
        setPalette(false);
        setAudit(false);
        return;
      }
      if (
        e.repeat ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        palette ||
        audit ||
        /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)
      )
        return;
      if (e.key.toLowerCase() === "i") void action("inject");
      if (e.key.toLowerCase() === "a" && verified) void action("approve");
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  return (
    <main className="console">
      <header>
        <Brand />
        <span className="mono">OPERATIONS CONSOLE</span>
        <button onClick={() => setPalette(true)}>
          Commands <kbd>⌘ K</kbd>
        </button>
      </header>
      {!p ? (
        <p role="status">{message || "Connecting to event stream…"}</p>
      ) : (
        <>
          <div className="toolrow">
            <select
              aria-label="Pipeline"
              value={id}
              onChange={(e) => {
                setId(e.target.value);
                setSelected("");
                setDraft(null);
                setMessage("");
              }}
            >
              {all.map((v) => (
                <option value={v.id} key={v.id}>
                  {v.source} → {v.target}
                </option>
              ))}
            </select>
            <span className={inc ? "amber" : "green"}>
              ● {inc ? "Drift detected" : "Healthy"}
            </span>
            <span className="spacer" />
            <select
              aria-label="Drift preset"
              value={preset}
              onChange={(e) => setPreset(e.target.value)}
            >
              {Object.entries(options).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
            <button
              className="primary"
              disabled={busy}
              onClick={() => action("inject")}
            >
              <Zap size={15} /> Inject drift
            </button>
            <button
              aria-label="Reset pipeline"
              disabled={busy}
              onClick={() => action("reset")}
            >
              <RotateCcw size={16} />
            </button>
          </div>
          <div className="metrics">
            {Object.entries({
              "Events / min": p.events.filter((e) => Date.now() - e.at < 60000)
                .length,
              Quarantined: inc?.proof.length ?? 0,
              "Healed total": p.audits.reduce((n, a) => n + a.proof.length, 0),
              "Avg recovery": p.audits.length
                ? Math.round(
                    p.audits.reduce((n, a) => n + a.approved - a.opened, 0) /
                      p.audits.length /
                      1000,
                  ) + "s"
                : "—",
            }).map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <section className="topology">
            <h2>
              <Activity size={17} /> Live topology
            </h2>
            <svg
              viewBox="0 0 800 102"
              role="img"
              aria-label="Input through validation gate to destination, with quarantine branch"
            >
              <g fill="none" stroke="var(--accent-signal)">
                <path d="M70 36H730" />
                <path
                  d="M320 36l55 44h110l55-44"
                  stroke={
                    inc ? "var(--accent-drift)" : "var(--border-hairline)"
                  }
                />
              </g>
              {[70, 320, 730].map((x) => (
                <circle
                  key={x}
                  cx={x}
                  cy="36"
                  r="5"
                  fill="var(--accent-signal)"
                />
              ))}
              <circle
                className="moving"
                r="3"
                fill={inc ? "var(--accent-drift)" : "var(--accent-signal)"}
              >
                <animateMotion
                  dur="3s"
                  repeatCount="indefinite"
                  path={
                    inc
                      ? "M70 36H320l55 44h110"
                      : event?.status === "replayed"
                        ? "M375 80h110l55-44h190"
                        : "M70 36H730"
                  }
                />
              </circle>
              <g fill="var(--text-secondary)" textAnchor="middle" fontSize="14">
                <text x="70" y="22">
                  {p.source}
                </text>
                <text x="320" y="22">
                  DriftGuard gate
                </text>
                <text x="430" y="71">
                  DLQ vault
                </text>
                <text x="730" y="22">
                  {p.target}
                </text>
              </g>
            </svg>
          </section>
          <div className="panes">
            <section>
              <h2>Event stream</h2>
              <div className="stream">
                {p.events.map((e) => (
                  <button
                    key={e.id}
                    className={event?.id === e.id ? "row active" : "row"}
                    onClick={() => setSelected(e.id)}
                  >
                    <span
                      className={e.status === "quarantined" ? "amber" : "green"}
                    >
                      {e.status}
                    </span>
                    <small>
                      {new Date(e.at).toLocaleTimeString()} · {e.id.slice(0, 6)}
                    </small>
                  </button>
                ))}
              </div>
            </section>
            <section>
              <h2>Diagnosis studio</h2>
              <div className="tabs">
                {["Schema diff", "Transform", "Replay"].map((t) => (
                  <button
                    key={t}
                    aria-pressed={tab === t}
                    onClick={() => setTab(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
              {tab === "Transform" ? (
                <>
                  <label htmlFor="patch">Declarative patch</label>
                  <textarea
                    id="patch"
                    disabled={!inc}
                    value={draft ?? json(inc?.patch ?? p.patches)}
                    onChange={(e) => {
                      if (draft === null && inc) setEditRevision(inc.revision);
                      setDraft(e.target.value);
                    }}
                  />
                  <button
                    disabled={!inc || busy}
                    onClick={() => action("verify")}
                  >
                    Verify edited patch
                  </button>
                </>
              ) : tab === "Replay" ? (
                <>
                  <small>After transform</small>
                  <pre>{json(proof?.output ?? event?.output)}</pre>
                  {inc?.proof.map((r) => (
                    <div key={r.id} className="proof">
                      {r.errors.length ? "×" : "✓"} {r.id.slice(0, 8)} ·{" "}
                      {r.errors.length ? "FAIL" : "PASS"} · {r.ms} ms
                    </div>
                  ))}
                </>
              ) : (
                <>
                  <div className="diff">
                    <div>
                      <small>Received payload</small>
                      <pre>{json(event?.input)}</pre>
                    </div>
                    {proof && (
                      <div>
                        <small>Verified candidate</small>
                        <pre className="candidate">{json(proof.output)}</pre>
                      </div>
                    )}
                  </div>
                  {event?.errors.map((err) => (
                    <p className="amber" key={err}>
                      {err}
                    </p>
                  ))}
                  <small>Canonical contract</small>
                  <pre>
                    {Object.entries(p.schema)
                      .map(([key, f]) => key + "   " + f.type)
                      .join("\n")}
                  </pre>
                </>
              )}
            </section>
            <section>
              <h2>Agent trace</h2>
              {inc ? (
                inc.trace.map((s) => (
                  <p className="trace" key={s.label}>
                    <Check size={14} />
                    {s.label}
                    <small>{new Date(s.at).toLocaleTimeString()}</small>
                  </p>
                ))
              ) : (
                <p>Monitoring the canonical contract.</p>
              )}
              <hr />
              <h2>Approval gate</h2>
              <p>
                {inc
                  ? passes +
                    " / " +
                    inc.proof.length +
                    " queued events pass replay."
                  : "Queue clear. Waiting for drift."}
              </p>
              <button
                className="primary"
                disabled={!verified || busy}
                onClick={() => action("approve")}
              >
                {busy ? "Processing…" : "Approve & drain"}{" "}
                {inc && "(" + inc.proof.length + ")"}
              </button>
              <button onClick={() => setAudit(!audit)}>
                Audit log ({p.audits.length})
              </button>
              {audit && (
                <div>
                  {p.audits.length === 0 && <p>No approvals yet.</p>}
                  {p.audits.map((a) => (
                    <a
                      className="report"
                      key={a.incident}
                      href={"/api/incidents/" + a.incident + "/audit"}
                    >
                      <Download size={14} />
                      {new Date(a.approved).toLocaleTimeString()} ·{" "}
                      {a.proof.length} events
                    </a>
                  ))}
                </div>
              )}
            </section>
          </div>
          <p role="status">{message}</p>
        </>
      )}
      <Command.Dialog
        open={palette}
        onOpenChange={setPalette}
        label="Console commands"
        title="Console commands"
      >
        <Command.Input placeholder="Search commands…" autoFocus />
        <Command.List>
          <Command.Empty>No commands found</Command.Empty>
          <Command.Item onSelect={() => action("inject")}>
            Inject selected drift
          </Command.Item>
          <Command.Item disabled={!verified} onSelect={() => action("approve")}>
            Approve verified repair
          </Command.Item>
          <Command.Item
            onSelect={() => {
              setPalette(false);
              setAudit(true);
            }}
          >
            Open audit log
          </Command.Item>
        </Command.List>
      </Command.Dialog>
    </main>
  );
}
