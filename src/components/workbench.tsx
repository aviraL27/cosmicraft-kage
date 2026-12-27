"use client";
import { useCallback, useEffect, useState } from "react";
import { Command } from "cmdk";
import { Activity, Check, Download } from "lucide-react";
import type { PipelineSnapshot } from "@/lib/store";
import { Brand } from "./brand";
import { request } from "./request";
import {
  WorkspaceAccess,
  PipelineForm,
  Connection,
  type Credentials,
} from "./connect";
const json = (v: unknown) => JSON.stringify(v, null, 2);
export function Workbench() {
  const [all, setAll] = useState<PipelineSnapshot[]>([]),
    [id, setId] = useState("");
  const [access, setAccess] = useState<"loading" | "open" | "closed">(
      "loading",
    ),
    [creating, setCreating] = useState(false),
    [connected, setConnected] = useState(false),
    [credentials, setCredentials] = useState<Credentials | null>(null),
    [recovery, setRecovery] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [editRevision, setEditRevision] = useState(0);
  const [tab, setTab] = useState("Schema diff"),
    [selected, setSelected] = useState(""),
    [draft, setDraft] = useState<string | null>(null);
  const [palette, setPalette] = useState(false),
    [audit, setAudit] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const refresh = useCallback(async () => {
    setAll(await request("pipelines"));
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (access !== "open") return;
    const load = () => refresh().catch((e) => setMessage(e.message));
    void load();
    const timer = setInterval(load, 1800);
    return () => clearInterval(timer);
  }, [refresh, access]);
  useEffect(() => {
    request("workspace")
      .then((w) => setAccess(w.id ? "open" : "closed"))
      .catch((e) => setMessage(e.message));
  }, []);
  const p = all.find((v) => v.id === id) ?? all[0],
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
      if (kind === "verify" && inc)
        await request("incidents/" + inc.id + "/diagnose", {
          patch: JSON.parse(draft ?? json(inc.patch)),
          revision: draft === null ? inc.revision : editRevision,
        });
      if (kind === "approve" && verified) {
        await request("incidents/" + inc.id + "/approve", {
          revision: inc.revision,
        });
        setMessage(passes + " repaired events ready for delivery.");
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
        {access === "open" && (
          <div>
            <button onClick={() => setPalette(true)}>
              Commands <kbd>Ctrl K</kbd>
            </button>{" "}
            <button
              onClick={async () => {
                try {
                  await request("workspace/close", {});
                  window.location.reload();
                } catch (e) {
                  setMessage((e as Error).message);
                }
              }}
            >
              Close workspace
            </button>
          </div>
        )}
      </header>
      {access === "closed" ? (
        <WorkspaceAccess
          onOpen={(key) => {
            setRecovery(key || "");
            setAccess("open");
          }}
        />
      ) : access === "loading" ? (
        <p role="status">{message || "Opening workspace..."}</p>
      ) : recovery ? (
        <section className="setup">
          <h2>Save your workspace key</h2>
          <p>
            This key opens your pipelines on another browser. Store it in your
            password manager.
          </p>
          <input
            aria-label="Workspace recovery key"
            readOnly
            value={recovery}
            onFocus={(e) => e.target.select()}
          />
          <button onClick={() => setRecovery("")}>I saved my key</button>
        </section>
      ) : !loaded ? (
        <p role="status">{message || "Loading pipelines..."}</p>
      ) : !p || creating ? (
        <PipelineForm
          onCancel={p ? () => setCreating(false) : undefined}
          onCreate={async (c) => {
            setCredentials(c);
            setId(c.id);
            setConnected(true);
            setCreating(false);
            await refresh();
          }}
        />
      ) : (
        <>
          <div className="toolrow">
            <select
              aria-label="Pipeline"
              value={p.id}
              onChange={(e) => {
                setId(e.target.value);
                setConnected(false);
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
            <button disabled={busy} onClick={() => setConnected(!connected)}>
              {connected ? "Hide connection" : "Connection details"}
            </button>
            <button className="primary" onClick={() => setCreating(true)}>
              New pipeline
            </button>
          </div>
          {connected && (
            <Connection
              key={p.id}
              id={p.id}
              credentials={credentials}
              setCredentials={setCredentials}
            />
          )}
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
              {event && Date.now() - event.at < 5000 && (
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
                        : event?.repaired
                          ? "M375 80h110l55-44h190"
                          : "M70 36H730"
                    }
                  />
                </circle>
              )}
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
                {!p.events.length && <p>Waiting for your first webhook.</p>}
                {p.events.map((e) => (
                  <button
                    key={e.id}
                    className={event?.id === e.id ? "row active" : "row"}
                    onClick={() => setSelected(e.id)}
                  >
                    <span
                      className={e.status === "quarantined" ? "amber" : "green"}
                    >
                      {e.repaired ? "repaired / " : ""}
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
        open={access === "open" && !!p && palette}
        onOpenChange={setPalette}
        label="Console commands"
        title="Console commands"
      >
        <Command.Input placeholder="Search commands…" autoFocus />
        <Command.List>
          <Command.Empty>No commands found</Command.Empty>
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
