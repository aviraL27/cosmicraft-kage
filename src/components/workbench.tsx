"use client";

import { useCallback, useEffect, useState } from "react";
import { Command } from "cmdk";
import {
  Activity,
  ArrowRight,
  Check,
  CheckCheck,
  Clock,
  Command as CommandIcon,
  Download,
  FileWarning,
  Home,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { PipelineSnapshot } from "@/lib/store";
import { Brand } from "./brand";
import { GhostMascot } from "./mascot";
import { request } from "./request";
import {
  WorkspaceAccess,
  PipelineForm,
  Connection,
  type Credentials,
} from "./connect";

const json = (v: unknown) => JSON.stringify(v, null, 2);

type EventStatus = "quarantined" | "ready" | "delivered";

function StatusBadge({
  status,
  repaired,
}: {
  status: EventStatus;
  repaired?: boolean;
}) {
  if (status === "quarantined") {
    return (
      <span className="status-pill quarantined">
        <ShieldAlert size={11} aria-hidden="true" />
        Quarantined
      </span>
    );
  }
  if (status === "delivered") {
    return (
      <span className="status-pill delivered">
        <CheckCheck size={11} aria-hidden="true" />
        Delivered
      </span>
    );
  }
  return (
    <span className="status-pill ready">
      <Clock size={11} aria-hidden="true" />
      {repaired ? "Repaired · Ready" : "Ready"}
    </span>
  );
}

export function Workbench() {
  const [all, setAll] = useState<PipelineSnapshot[]>([]);
  const [id, setId] = useState("");
  const [access, setAccess] = useState<"loading" | "open" | "closed">(
    "loading",
  );
  const [creating, setCreating] = useState(false);
  const [connected, setConnected] = useState(false);
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [recovery, setRecovery] = useState("");
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [editRevision, setEditRevision] = useState(0);
  const [tab, setTab] = useState("Schema diff");
  const [selected, setSelected] = useState("");
  const [draft, setDraft] = useState<string | null>(null);
  const [palette, setPalette] = useState(false);
  const [audit, setAudit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [shortcutLabel, setShortcutLabel] = useState("Ctrl K");

  useEffect(() => {
    const isApple =
      typeof navigator !== "undefined" &&
      /mac|iphone|ipad|ipod/i.test(
        (navigator as Navigator & { userAgentData?: { platform?: string } })
          .userAgentData?.platform ||
          navigator.platform ||
          navigator.userAgent,
      );
    if (isApple) setShortcutLabel("⌘K");
  }, []);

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

  const p = all.find((v) => v.id === id) ?? all[0];
  const inc = p?.incident;
  const event = p?.events.find((e) => e.id === selected) ?? p?.events[0];
  const proof = inc?.proof.find((r) => r.id === event?.id);
  const passes = inc?.proof.filter((r) => !r.errors.length).length ?? 0;
  const verified =
    !!inc && passes === inc.proof.length && passes > 0 && draft === null;

  const readyCount = p?.events.filter((e) => e.status === "ready").length ?? 0;
  const deliveredCount =
    p?.events.filter((e) => e.status === "delivered").length ?? 0;
  const quarantinedCount = inc?.proof.length ?? 0;

  async function simulate(
    preset: "healthy" | "rename" | "camel" | "nested" | "deliver",
  ) {
    if (!p || busy) return;
    setBusy(true);
    setPalette(false);
    setMessage("");
    try {
      const res = await request("pipelines/" + p.id + "/simulate", { preset });
      setDraft(null);
      if (preset === "deliver") {
        setMessage(
          `Receiver acknowledged ${res.delivered} event${res.delivered === 1 ? "" : "s"} → Delivered.`,
        );
      } else if (preset === "healthy") {
        setMessage("Valid webhook ingested → Ready for delivery.");
      } else {
        setMessage(
          `Drifted webhook (${preset}) quarantined — inspect the synthesized patch & dry-run proof below.`,
        );
        if (res.id) setSelected(res.id);
      }
      await refresh();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Simulation failed");
    } finally {
      setBusy(false);
    }
  }

  async function action(kind: string) {
    if (!p || busy) return;
    setBusy(true);
    setPalette(false);
    setMessage("");
    try {
      if (kind === "verify" && inc) {
        await request("incidents/" + inc.id + "/diagnose", {
          patch: JSON.parse(draft ?? json(inc.patch)),
          revision: draft === null ? inc.revision : editRevision,
        });
      }
      if (kind === "approve" && verified) {
        await request("incidents/" + inc.id + "/approve", {
          revision: inc.revision,
        });
        setMessage(
          passes +
            " verified event" +
            (passes === 1 ? "" : "s") +
            " moved to Ready for delivery.",
        );
      }
      setDraft(null);
      await refresh();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  async function closeWorkspace() {
    setPalette(false);
    try {
      await request("workspace/close", {});
      window.location.reload();
    } catch (e) {
      setMessage((e as Error).message);
    }
  }

  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        access === "open" &&
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        setPalette((v) => !v);
        return;
      }
      if (e.key === "Escape") {
        setPalette(false);
        setAudit(false);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName ?? "";
      if (
        e.repeat ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        palette ||
        audit ||
        /INPUT|TEXTAREA|SELECT/.test(tag)
      )
        return;

      if (e.key.toLowerCase() === "a" && verified) void action("approve");
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });

  async function copyRecovery() {
    if (!recovery) return;
    try {
      await navigator.clipboard.writeText(recovery);
      setCopiedRecovery(true);
      window.setTimeout(() => setCopiedRecovery(false), 1800);
    } catch {
      setCopiedRecovery(false);
    }
  }

  const metricItems = p
    ? [
        {
          label: "Events / min",
          value: p.events.filter((e) => Date.now() - e.at < 60000).length,
          tone: "text-[var(--ink)]",
        },
        {
          label: "Quarantined",
          value: quarantinedCount,
          tone:
            quarantinedCount > 0
              ? "text-[var(--acrylic-edge)]"
              : "text-[var(--ink)]",
        },
        {
          label: "Healed total",
          value: p.audits.reduce((n, a) => n + a.proof.length, 0),
          tone: "text-[var(--verified)]",
        },
        {
          label: "Avg recovery",
          value: p.audits.length
            ? Math.round(
                p.audits.reduce((n, a) => n + a.approved - a.opened, 0) /
                  p.audits.length /
                  1000,
              ) + "s"
            : "—",
          tone: "text-[var(--ink)]",
        },
      ]
    : [];

  return (
    <main className="console min-h-screen bg-[var(--bg-paper)] pb-12 text-[var(--ink)]">
      <header className="mb-2 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rule)] py-3">
        <div className="flex items-center gap-3">
          <Brand size={28} />
          <span className="hidden border-l border-[var(--rule)] pl-3 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--ink-muted)] sm:inline-block">
            Operations Console
          </span>
        </div>

        {access === "open" && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPalette(true)}
              aria-haspopup="dialog"
              aria-expanded={palette}
              className="cmdk-trigger px-3 py-1.5 text-xs"
            >
              <CommandIcon size={13} aria-hidden="true" />
              <span>Commands</span>
              <kbd className="rounded border border-[var(--rule)] bg-[var(--bg-paper-alt)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ink-secondary)]">
                {shortcutLabel}
              </kbd>
            </button>
            <button
              type="button"
              className="px-3 py-1.5 text-xs"
              onClick={closeWorkspace}
            >
              <LogOut size={13} aria-hidden="true" />
              <span>Close workspace</span>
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
          onDemo={() => {
            setRecovery("");
            setLoaded(false);
            setAccess("open");
          }}
        />
      ) : access === "loading" ? (
        <section className="setup" role="status">
          <div className="flex items-center gap-3">
            <GhostMascot pose="compact" size={32} label="" />
            <p className="m-0 font-mono text-sm text-[var(--ink-secondary)]">
              {message || "Opening workspace..."}
            </p>
          </div>
        </section>
      ) : recovery ? (
        <section className="setup" aria-labelledby="save-key-heading">
          <span className="eyebrow">
            <KeyRound size={13} />
            One-Time Recovery Key
          </span>
          <h2
            id="save-key-heading"
            className="mt-2 font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--ink)]"
          >
            Save your workspace key
          </h2>
          <p className="mt-2 text-sm text-[var(--ink-secondary)]">
            This key opens your pipelines on another browser. Store it in your
            password manager before continuing.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <input
              aria-label="Workspace recovery key"
              readOnly
              value={recovery}
              onFocus={(e) => e.target.select()}
              className="m-0 min-w-0 flex-1 bg-[var(--bg-code)] px-3 py-2 font-mono text-xs text-[var(--ink)]"
            />
            <button type="button" onClick={copyRecovery}>
              {copiedRecovery ? (
                <>
                  <Check size={14} className="text-[var(--verified)]" />
                  Copied
                </>
              ) : (
                "Copy key"
              )}
            </button>
          </div>
          <div className="mt-5">
            <button
              type="button"
              className="primary"
              onClick={() => setRecovery("")}
            >
              I saved my key
            </button>
          </div>
        </section>
      ) : !loaded ? (
        <section className="setup" role="status">
          <div className="flex items-center gap-3">
            <GhostMascot pose="compact" size={32} label="" />
            <p className="m-0 font-mono text-sm text-[var(--ink-secondary)]">
              {message || "Loading pipelines..."}
            </p>
          </div>
        </section>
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
          {/* Pipeline Selector & Toolbar */}
          <div className="toolrow flex flex-wrap items-center gap-2.5 py-4">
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
              className="min-w-[200px] bg-[var(--bg-card)] font-mono text-xs text-[var(--ink)]"
            >
              {all.map((v) => (
                <option value={v.id} key={v.id}>
                  {v.source} → {v.target}
                </option>
              ))}
            </select>

            {inc ? (
              <span className="status-pill drift">
                <FileWarning size={12} aria-hidden="true" />
                Drift detected
              </span>
            ) : (
              <span className="status-pill verified">
                <ShieldCheck size={12} aria-hidden="true" />
                Healthy
              </span>
            )}

            <div className="hidden items-center gap-2 pl-1 md:flex">
              <GhostMascot pose="compact" size={26} label="" />
              <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                {inc
                  ? `${quarantinedCount} event${quarantinedCount === 1 ? "" : "s"} in quarantine tray`
                  : "Watching canonical contract"}
              </span>
            </div>

            <span className="spacer" />

            <button
              type="button"
              disabled={busy}
              onClick={() => setConnected(!connected)}
              className="text-xs"
            >
              <KeyRound size={13} />
              {connected ? "Hide connection" : "Connection details"}
            </button>
            <button
              type="button"
              className="primary text-xs"
              onClick={() => setCreating(true)}
            >
              <Plus size={14} />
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

          {/* Live Simulation Bar (real backend events in SQLite) */}
          <div
            className="mb-3 flex flex-wrap items-center justify-between gap-2 border-y border-[var(--rule)] py-2.5"
            role="region"
            aria-label="Live backend simulation controls"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--vermilion)]">
                Simulate
              </span>
              <button
                type="button"
                className="px-2.5 py-1 text-xs"
                disabled={busy}
                onClick={() => simulate("healthy")}
              >
                + Valid event
              </button>
              <button
                type="button"
                className="px-2.5 py-1 text-xs"
                disabled={busy}
                onClick={() => simulate("rename")}
              >
                Drift: rename
              </button>
              <button
                type="button"
                className="px-2.5 py-1 text-xs"
                disabled={busy}
                onClick={() => simulate("camel")}
              >
                Drift: camelCase
              </button>
              <button
                type="button"
                className="px-2.5 py-1 text-xs"
                disabled={busy}
                onClick={() => simulate("nested")}
              >
                Drift: nested + type
              </button>
            </div>
            <button
              type="button"
              className="btn-verified px-2.5 py-1 text-xs"
              disabled={busy || readyCount === 0}
              onClick={() => simulate("deliver")}
            >
              <CheckCheck size={13} aria-hidden="true" />
              Acknowledge delivery ({readyCount})
            </button>
          </div>

          {/* Metrics Row */}
          <div className="metrics" role="region" aria-label="Pipeline metrics">
            {metricItems.map((m) => (
              <div key={m.label}>
                <small className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                  {m.label}
                </small>
                <strong className={`mt-1 ${m.tone}`}>{m.value}</strong>
              </div>
            ))}
          </div>

          {/* Live Topology */}
          <section className="topology" aria-labelledby="topology-heading">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 id="topology-heading" className="m-0 text-base">
                <Activity size={16} className="text-[var(--vermilion)]" />
                Live topology
              </h2>
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--ink-muted)]">
                <span className="status-pill verified">Verified</span>
                <span className="status-pill ready">
                  Ready ({readyCount})
                </span>
                <span className="status-pill delivered">
                  Delivered ({deliveredCount})
                </span>
                <span className="status-pill quarantined">
                  Quarantined ({quarantinedCount})
                </span>
              </div>
            </div>

            <svg
              viewBox="0 0 800 112"
              className="w-full"
              style={{ maxHeight: 128 }}
              role="img"
              aria-label="Input through validation gate to destination, with quarantine branch"
            >
              {/* Main conveyor path */}
              <line
                x1="76"
                y1="38"
                x2="724"
                y2="38"
                stroke="var(--rule-strong)"
                strokeWidth="2"
              />
              {/* Quarantine branch tray */}
              <path
                d="M320 38 L368 82 H492 L540 38"
                fill="none"
                stroke={inc ? "var(--acrylic-edge)" : "var(--rule)"}
                strokeWidth={inc ? "2.25" : "1.5"}
                strokeDasharray={inc ? undefined : "5 4"}
              />
              {/* Acrylic DLQ tray backing */}
              <rect
                x="368"
                y="66"
                width="124"
                height="32"
                rx="6"
                fill={inc ? "var(--acrylic)" : "var(--bg-paper-alt)"}
                stroke={inc ? "var(--acrylic-edge)" : "var(--rule)"}
                strokeWidth="1.25"
              />
              {/* Source node */}
              <circle
                cx="76"
                cy="38"
                r="7"
                fill="var(--bg-card)"
                stroke="var(--ink)"
                strokeWidth="2"
              />
              {/* DriftGuard Gate diamond */}
              <polygon
                points="320,27 331,38 320,49 309,38"
                fill={inc ? "var(--amber-soft)" : "var(--verified-soft)"}
                stroke={inc ? "var(--amber-drift)" : "var(--verified)"}
                strokeWidth="2"
              />
              {/* Destination node */}
              <rect
                x="717"
                y="31"
                width="14"
                height="14"
                rx="2"
                fill={
                  deliveredCount > 0 ? "var(--ink)" : "var(--bg-card)"
                }
                stroke="var(--ink)"
                strokeWidth="2"
              />

              {/* Live event packet indicator */}
              {event && Date.now() - event.at < 5000 && (
                <circle
                  className="moving"
                  r="4"
                  fill={
                    inc
                      ? "var(--acrylic-edge)"
                      : event.status === "delivered"
                        ? "var(--ink)"
                        : "var(--vermilion)"
                  }
                >
                  <animateMotion
                    dur="3s"
                    repeatCount="indefinite"
                    path={
                      inc
                        ? "M76 38H320l48 44h124"
                        : event?.repaired
                          ? "M368 82h124l48-44h184"
                          : "M76 38H724"
                    }
                  />
                </circle>
              )}

              {/* Crisp labels */}
              <g
                fill="var(--ink-secondary)"
                textAnchor="middle"
                fontSize="12"
                fontFamily="var(--font-mono)"
              >
                <text x="76" y="20">
                  {p.source}
                </text>
                <text x="320" y="18" fill="var(--ink)" fontWeight="600">
                  DriftGuard gate
                </text>
                <text
                  x="430"
                  y="86"
                  fill={inc ? "var(--acrylic-edge)" : "var(--ink-muted)"}
                  fontWeight={inc ? "600" : "500"}
                >
                  DLQ tray{inc ? ` (${inc.proof.length})` : ""}
                </text>
                <text x="724" y="20">
                  {p.target}
                </text>
              </g>
            </svg>
          </section>

          {/* 3-Pane Sorting Workbench */}
          <div className="panes">
            {/* Pane 1: Event Stream */}
            <section aria-labelledby="event-stream-heading">
              <h2 id="event-stream-heading">Event stream</h2>
              <div className="stream">
                {!p.events.length && (
                  <div className="py-6">
                    <p className="m-0 text-sm text-[var(--ink-secondary)]">
                      Waiting for your first webhook.
                    </p>
                    <p className="mt-1 mb-0 font-mono text-[11px] text-[var(--ink-muted)]">
                      Open Connection details to view your POST URL and bearer
                      token.
                    </p>
                  </div>
                )}
                {p.events.map((e) => {
                  const isSelected = event?.id === e.id;
                  return (
                    <button
                      type="button"
                      key={e.id}
                      className={
                        isSelected
                          ? "row active border-l-2 border-l-[var(--vermilion)] bg-[var(--bg-paper-alt)]"
                          : "row"
                      }
                      onClick={() => setSelected(e.id)}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <StatusBadge
                          status={e.status}
                          repaired={e.repaired}
                        />
                        <small className="font-mono text-[11px] text-[var(--ink-muted)]">
                          {e.id.slice(0, 6)}
                        </small>
                      </div>
                      <small className="mt-1 font-mono text-[11px] text-[var(--ink-secondary)]">
                        {new Date(e.at).toLocaleTimeString()}
                      </small>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Pane 2: Diagnosis Studio */}
            <section aria-labelledby="diagnosis-studio-heading">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 id="diagnosis-studio-heading" className="m-0">
                  Diagnosis studio
                </h2>
                {verified && (
                  <span className="status-pill verified">
                    <ShieldCheck size={11} aria-hidden="true" />
                    Verified
                  </span>
                )}
              </div>

              <div className="tabs" role="group" aria-label="Diagnosis views">
                {["Schema diff", "Transform", "Replay"].map((t) => (
                  <button
                    type="button"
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
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="patch" className="text-xs font-mono">
                      Declarative patch
                    </label>
                    {draft !== null && (
                      <span className="status-pill drift">Unsaved edits</span>
                    )}
                  </div>
                  <textarea
                    id="patch"
                    disabled={!inc}
                    value={draft ?? json(inc?.patch ?? p.patches)}
                    onChange={(e) => {
                      if (draft === null && inc) setEditRevision(inc.revision);
                      setDraft(e.target.value);
                    }}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!inc || busy}
                      onClick={() => action("verify")}
                    >
                      <ShieldCheck size={14} />
                      Verify edited patch
                    </button>
                    {draft !== null && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setDraft(null)}
                      >
                        Reset draft
                      </button>
                    )}
                  </div>
                </>
              ) : tab === "Replay" ? (
                <>
                  <small className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                    After transform
                  </small>
                  <pre>{json(proof?.output ?? event?.output)}</pre>
                  <div className="mt-3 space-y-1.5">
                    {inc?.proof.map((r) => {
                      const ok = !r.errors.length;
                      return (
                        <div
                          key={r.id}
                          className={`proof flex items-center justify-between rounded-[var(--control)] border px-2.5 py-1.5 ${
                            ok
                              ? "border-[var(--verified)] bg-[var(--verified-soft)] text-[var(--verified)]"
                              : "border-[var(--amber-drift)] bg-[var(--amber-soft)] text-[var(--amber-drift)]"
                          }`}
                        >
                          <span>
                            {ok ? "✓" : "×"} {r.id.slice(0, 8)} ·{" "}
                            {ok ? "PASS" : "FAIL"}
                          </span>
                          <span>{r.ms} ms</span>
                        </div>
                      );
                    })}
                    {!inc && (
                      <p className="text-xs text-[var(--ink-muted)]">
                        No active replay proofs. Quarantined events will be
                        verified here automatically.
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="diff">
                    <div>
                      <small className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                        Received payload
                      </small>
                      <pre>{json(event?.input)}</pre>
                    </div>
                    {proof && (
                      <div>
                        <small className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--verified)]">
                          Verified candidate
                        </small>
                        <pre className="candidate">{json(proof.output)}</pre>
                      </div>
                    )}
                  </div>

                  {event?.errors.map((err) => (
                    <p
                      className="my-2 rounded-[var(--control)] border border-[var(--amber-drift)] bg-[var(--amber-soft)] px-2.5 py-1.5 font-mono text-xs text-[var(--amber-drift)]"
                      key={err}
                    >
                      {err}
                    </p>
                  ))}

                  <small className="mt-3 block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                    Canonical contract
                  </small>
                  <pre>
                    {Object.entries(p.schema)
                      .map(([key, f]) => key + "   " + f.type)
                      .join("\n")}
                  </pre>
                </>
              )}
            </section>

            {/* Pane 3: Agent Trace & Approval Gate */}
            <section aria-labelledby="agent-trace-heading">
              <h2 id="agent-trace-heading">Agent trace</h2>
              {inc ? (
                <div className="divide-y divide-[var(--rule)] border-t border-[var(--rule)]">
                  {inc.trace.map((s) => (
                    <p
                      className="trace m-0 py-2.5 text-xs text-[var(--ink)]"
                      key={s.label}
                    >
                      <Check
                        size={13}
                        className="shrink-0 text-[var(--verified)]"
                        aria-hidden="true"
                      />
                      <span>{s.label}</span>
                      <small className="ml-auto font-mono text-[10px] text-[var(--ink-muted)] tabular-nums">
                        {new Date(s.at).toLocaleTimeString()}
                      </small>
                    </p>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[var(--ink-secondary)]">
                  Monitoring the canonical contract.
                </p>
              )}

              <hr />

              <h2 id="approval-gate-heading">Approval gate</h2>
              <p className="text-sm text-[var(--ink-secondary)] tabular-nums">
                {inc
                  ? passes +
                    " / " +
                    inc.proof.length +
                    " queued events pass replay."
                  : "Queue clear. Waiting for drift."}
              </p>

              {/* State legend for grayscale-clear Verified vs Ready vs Delivered */}
              <div className="my-3 divide-y divide-[var(--rule)] border-y border-[var(--rule)] text-xs text-[var(--ink-secondary)]">
                <div className="flex items-center justify-between py-2">
                  <span className="font-mono font-semibold text-[var(--verified)]">
                    Verified
                  </span>
                  <span className="tabular-nums">
                    {inc
                      ? `${passes}/${inc.proof.length} dry-run`
                      : "Contract OK"}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="font-mono font-semibold text-[var(--vermilion)]">
                    Ready
                  </span>
                  <span className="tabular-nums">
                    {readyCount} awaiting receiver
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="font-mono font-semibold text-[var(--ink)]">
                    Delivered
                  </span>
                  <span className="tabular-nums">
                    {deliveredCount} acknowledged
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={verified ? "btn-verified" : "primary"}
                  disabled={!verified || busy}
                  onClick={() => action("approve")}
                >
                  <ShieldCheck size={14} />
                  {busy ? "Processing…" : "Approve & drain"}{" "}
                  {inc && "(" + inc.proof.length + ")"}
                </button>
                <button type="button" onClick={() => setAudit(!audit)}>
                  <Download size={13} />
                  Audit log ({p.audits.length})
                </button>
              </div>

              {verified && (
                <p className="mt-2 mb-0 font-mono text-[11px] text-[var(--verified)]">
                  Press{" "}
                  <kbd className="rounded border border-[var(--verified)] bg-[var(--verified-soft)] px-1 py-0.5">
                    A
                  </kbd>{" "}
                  to approve verified repair.
                </p>
              )}

              {audit && (
                <div className="mt-3 divide-y divide-[var(--rule)] border-t border-[var(--rule)]">
                  {p.audits.length === 0 && (
                    <p className="m-0 py-3 text-xs text-[var(--ink-muted)]">
                      No approvals yet.
                    </p>
                  )}
                  {p.audits.map((a) => (
                    <a
                      className="report flex items-center justify-between py-2.5 text-xs text-[var(--ink)] hover:text-[var(--vermilion)]"
                      key={a.incident}
                      href={"/api/incidents/" + a.incident + "/audit"}
                    >
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Download
                          size={13}
                          className="text-[var(--verified)]"
                        />
                        {new Date(a.approved).toLocaleTimeString()}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--ink-secondary)] tabular-nums">
                        {a.proof.length} events
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </section>
          </div>

          {message && (
            <p
              role="status"
              className="mt-4 rounded-[var(--control)] border border-[var(--rule-strong)] bg-[var(--bg-card)] px-3.5 py-2.5 font-mono text-xs text-[var(--ink)] shadow-[var(--shadow-soft)]"
            >
              {message}
            </p>
          )}
        </>
      )}

      <Command.Dialog
        open={access === "open" && palette}
        onOpenChange={setPalette}
        label="Console commands"
      >
        <Command.Input placeholder="Search commands, pipelines, or events…" autoFocus />
        <Command.List>
          <Command.Empty>No matching commands.</Command.Empty>

          {p && !creating && !recovery && (
            <Command.Group heading="Repair actions">
              <Command.Item
                value="approve verified repair drain"
                disabled={!verified || busy}
                onSelect={() => void action("approve")}
              >
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck size={14} className="text-[var(--verified)]" />
                  Approve &amp; drain verified repair
                  {inc ? ` (${inc.proof.length})` : ""}
                </span>
                <kbd className="rounded border border-[var(--rule)] bg-[var(--bg-paper)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ink-muted)]">
                  A
                </kbd>
              </Command.Item>

              {inc && draft !== null && (
                <Command.Item
                  value="verify edited patch diagnose"
                  disabled={busy}
                  onSelect={() => void action("verify")}
                >
                  <span className="inline-flex items-center gap-2">
                    <Check size={14} className="text-[var(--vermilion)]" />
                    Verify edited patch
                  </span>
                </Command.Item>
              )}

              <Command.Item
                value="connection details keys webhook outbox"
                onSelect={() => {
                  setPalette(false);
                  setConnected((v) => !v);
                }}
              >
                <span className="inline-flex items-center gap-2">
                  <KeyRound size={14} className="text-[var(--ink-secondary)]" />
                  {connected
                    ? "Hide connection details"
                    : "Show connection details"}
                </span>
              </Command.Item>

              <Command.Item
                value="audit log history approvals"
                onSelect={() => {
                  setPalette(false);
                  setAudit((v) => !v);
                }}
              >
                <span className="inline-flex items-center gap-2">
                  <Download size={14} className="text-[var(--ink-secondary)]" />
                  {audit ? "Hide audit log" : "Open audit log"} ({p.audits.length})
                </span>
              </Command.Item>

              {p.audits.length > 0 && (
                <Command.Item
                  value="export download latest audit packet"
                  onSelect={() => {
                    setPalette(false);
                    const latest = p.audits[0];
                    if (latest) {
                      window.location.href =
                        "/api/incidents/" + latest.incident + "/audit";
                    }
                  }}
                >
                  <span className="inline-flex items-center gap-2">
                    <Download size={14} className="text-[var(--verified)]" />
                    Export latest audit packet
                  </span>
                </Command.Item>
              )}
            </Command.Group>
          )}

          {p && !creating && !recovery && (
            <>
              <Command.Separator />
              <Command.Group heading="Diagnosis view">
                {(["Schema diff", "Transform", "Replay"] as const).map((t) => (
                  <Command.Item
                    key={t}
                    value={`view tab ${t.toLowerCase()}`}
                    onSelect={() => {
                      setTab(t);
                      setPalette(false);
                    }}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Activity size={14} className="text-[var(--ink-secondary)]" />
                      Switch to {t}
                    </span>
                    {tab === t && (
                      <span className="font-mono text-[10px] text-[var(--verified)]">
                        Active
                      </span>
                    )}
                  </Command.Item>
                ))}
              </Command.Group>
            </>
          )}

          {p && !creating && !recovery && p.events.length > 0 && (
            <>
              <Command.Separator />
              <Command.Group heading="Recent events">
                {p.events.slice(0, 5).map((ev) => (
                  <Command.Item
                    key={ev.id}
                    value={`event ${ev.id} ${ev.status}`}
                    onSelect={() => {
                      setSelected(ev.id);
                      setTab(ev.status === "quarantined" ? "Schema diff" : "Replay");
                      setPalette(false);
                    }}
                  >
                    <span className="inline-flex items-center gap-2 font-mono text-xs tabular-nums">
                      <ArrowRight size={12} className="text-[var(--ink-muted)]" />
                      {ev.id.slice(0, 8)}
                    </span>
                    <span className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                      {ev.status}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            </>
          )}

          {!recovery && (
            <>
              <Command.Separator />
              <Command.Group heading="Pipelines">
                {all.map((item) => (
                  <Command.Item
                    key={item.id}
                    value={`pipeline ${item.source} ${item.target} ${item.id}`}
                    onSelect={() => {
                      setId(item.id);
                      setCreating(false);
                      setConnected(false);
                      setSelected("");
                      setDraft(null);
                      setMessage("");
                      setPalette(false);
                    }}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Activity size={14} className="text-[var(--ink-secondary)]" />
                      {item.source} → {item.target}
                    </span>
                    {p?.id === item.id && !creating && (
                      <span className="font-mono text-[10px] text-[var(--verified)]">
                        Current
                      </span>
                    )}
                  </Command.Item>
                ))}

                {creating ? (
                  <Command.Item
                    value="cancel new pipeline back"
                    onSelect={() => {
                      setCreating(false);
                      setPalette(false);
                    }}
                  >
                    <span className="inline-flex items-center gap-2">
                      <ArrowRight size={14} className="text-[var(--ink-secondary)]" />
                      Back to active pipeline
                    </span>
                  </Command.Item>
                ) : (
                  <Command.Item
                    value="new create connect pipeline"
                    onSelect={() => {
                      setCreating(true);
                      setPalette(false);
                    }}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Plus size={14} className="text-[var(--vermilion)]" />
                      {p ? "New pipeline" : "Connect your first pipeline"}
                    </span>
                  </Command.Item>
                )}
              </Command.Group>
            </>
          )}

          <Command.Separator />
          <Command.Group heading="Workspace">
            <Command.Item
              value="refresh reload sync pipelines"
              onSelect={() => {
                setPalette(false);
                refresh().catch((e) => setMessage((e as Error).message));
              }}
            >
              <span className="inline-flex items-center gap-2">
                <RefreshCw size={14} className="text-[var(--ink-secondary)]" />
                Refresh pipelines
              </span>
            </Command.Item>
            <Command.Item
              value="home landing page overview"
              onSelect={() => {
                setPalette(false);
                window.location.href = "/";
              }}
            >
              <span className="inline-flex items-center gap-2">
                <Home size={14} className="text-[var(--ink-secondary)]" />
                Go to landing page
              </span>
            </Command.Item>
            <Command.Item
              value="close lock sign out workspace"
              onSelect={() => void closeWorkspace()}
            >
              <span className="inline-flex items-center gap-2">
                <LogOut size={14} className="text-[var(--ink-secondary)]" />
                Close workspace
              </span>
            </Command.Item>
          </Command.Group>
        </Command.List>
        <div className="cmdk-footer">
          <span>↑↓ Navigate · ↵ Run · Esc Close</span>
          <span className="tabular-nums">{shortcutLabel}</span>
        </div>
      </Command.Dialog>
    </main>
  );
}
