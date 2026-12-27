"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  KeyRound,
  RefreshCw,
  Send,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { GhostMascot } from "./mascot";
import { request } from "./request";

export type Credentials = { id: string; producer?: string; consumer?: string };

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={label}
      className="shrink-0 px-2.5 py-1.5 text-xs font-mono"
    >
      {copied ? (
        <>
          <Check size={13} className="text-[var(--verified)]" />
          Copied
        </>
      ) : (
        <>
          <Copy size={13} />
          Copy
        </>
      )}
    </button>
  );
}

export function WorkspaceAccess({
  onOpen,
  onDemo,
}: {
  onOpen: (key?: string) => void;
  onDemo?: () => void;
}) {
  const [key, setKey] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function launchDemo() {
    setBusy(true);
    setMessage("");
    try {
      await request("demo/start", {});
      if (onDemo) onDemo();
      else onOpen("");
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function enter(create: boolean) {
    setBusy(true);
    setMessage("");
    try {
      const w = await request(
        create ? "workspace/create" : "workspace/open",
        create ? {} : { key: key.trim() },
      );
      onOpen(w.key);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="setup" aria-labelledby="workspace-access-heading">
      <div className="flex items-start justify-between gap-4 border-b border-[var(--rule)] pb-5">
        <div>
          <span className="eyebrow">
            <span
              className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--vermilion)]"
              aria-hidden="true"
            />
            Empty Workspace
          </span>
          <h1
            id="workspace-access-heading"
            className="mt-2 font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight text-[var(--ink)]"
          >
            Your webhook workspace
          </h1>
          <p className="mt-2 max-w-[46ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
            Every workspace starts completely empty—no fake events or demo
            pipelines. Create a workspace to connect your first pipeline, or
            reopen an existing one with its recovery key.
          </p>
        </div>
        <div className="hidden shrink-0 sm:block">
          <GhostMascot pose="compact" size={44} label="" />
        </div>
      </div>

      <div className="mt-6 border-t border-[var(--rule)] pt-5">
        <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--ink)]">
          Try the live simulation
        </h2>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          Built for hackathon judges and quick walkthroughs: spins up a real
          isolated SQLite workspace with a{" "}
          <span className="font-mono text-xs text-[var(--ink)]">
            Checkout API → Fulfillment CRM
          </span>{" "}
          pipeline so you can trigger drift, inspect real proofs, approve
          repairs, and acknowledge delivery.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn-vermilion"
            disabled={busy}
            onClick={launchDemo}
          >
            <Send size={15} />
            {busy ? "Starting demo…" : "Launch live demo"}
          </button>
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => enter(true)}
          >
            <ShieldCheck size={15} />
            {busy ? "Creating…" : "Create empty workspace"}
          </button>
        </div>
      </div>

      <form
        className="mt-6 border-t border-[var(--rule)] pt-5"
        onSubmit={(e) => {
          e.preventDefault();
          void enter(false);
        }}
      >
        <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--ink)]">
          Reopen existing workspace
        </h2>
        <label htmlFor="existing-workspace-key">
          Existing workspace key
          <input
            id="existing-workspace-key"
            type="password"
            required
            placeholder="Paste your saved recovery key"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            autoComplete="off"
          />
        </label>
        <button disabled={busy} type="submit">
          <KeyRound size={15} />
          Open workspace
        </button>
      </form>

      {message && (
        <p
          role="status"
          className="mt-4 rounded-[var(--control)] border border-[var(--amber-drift)] bg-[var(--amber-soft)] px-3 py-2 font-mono text-xs text-[var(--amber-drift)]"
        >
          {message}
        </p>
      )}
    </section>
  );
}

export function PipelineForm({
  onCreate,
  onCancel,
}: {
  onCreate: (c: Credentials) => Promise<void>;
  onCancel?: () => void;
}) {
  const [source, setSource] = useState("");
  const [target, setTarget] = useState("");
  const [sample, setSample] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <section className="setup" aria-labelledby="connect-pipeline-heading">
      <div className="flex items-start justify-between gap-4 border-b border-[var(--rule)] pb-5">
        <div>
          <span className="eyebrow">
            <span
              className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--vermilion)]"
              aria-hidden="true"
            />
            {onCancel ? "New Pipeline" : "One Step to Start"}
          </span>
          <h2
            id="connect-pipeline-heading"
            className="mt-2 font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-[var(--ink)]"
          >
            Connect a pipeline
          </h2>
          <p className="mt-2 max-w-[54ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
            Paste one known-good JSON object from your source. Its field paths
            and types become the required contract. The sample payload itself is
            discarded immediately.
          </p>
        </div>
        <div className="hidden shrink-0 sm:block">
          <GhostMascot pose="compact" size={42} label="" />
        </div>
      </div>

      <form
        className="mt-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setMessage("");
          try {
            await onCreate(
              await request("pipelines", {
                source,
                target,
                sample: JSON.parse(sample),
              }),
            );
          } catch (err) {
            setMessage(
              err instanceof Error ? err.message : "Could not create pipeline",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label htmlFor="pipeline-source" className="mt-0">
            Source name
            <input
              id="pipeline-source"
              required
              maxLength={80}
              placeholder="e.g. billing-webhooks"
              value={source}
              onChange={(e) => setSource(e.target.value)}
            />
          </label>
          <label htmlFor="pipeline-target" className="mt-0">
            Destination name
            <input
              id="pipeline-target"
              required
              maxLength={80}
              placeholder="e.g. customer-crm"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            />
          </label>
        </div>

        <label htmlFor="pipeline-sample">
          Known-good JSON payload
          <textarea
            id="pipeline-sample"
            required
            rows={8}
            className="min-h-[180px] resize-y bg-[var(--bg-code)] font-mono text-xs leading-relaxed text-[var(--ink)]"
            placeholder={'{\n  "event_id": "evt_1001",\n  "customer_email": "buyer@example.com",\n  "amount_cents": 4900\n}'}
            value={sample}
            onChange={(e) => setSample(e.target.value)}
          />
        </label>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className="primary" disabled={busy} type="submit">
            <Send size={14} />
            {busy ? "Creating…" : "Create pipeline"}
          </button>
          {onCancel && (
            <button type="button" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </form>

      {message && (
        <p
          role="status"
          className="mt-4 rounded-[var(--control)] border border-[var(--amber-drift)] bg-[var(--amber-soft)] px-3 py-2 font-mono text-xs text-[var(--amber-drift)]"
        >
          {message}
        </p>
      )}
    </section>
  );
}

export function Connection({
  id,
  credentials,
  setCredentials,
}: {
  id: string;
  credentials: Credentials | null;
  setCredentials: (value: Credentials) => void;
}) {
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState("");
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const keys = credentials?.id === id ? credentials : { id };
  const webhookUrl = `${origin}/api/webhooks/${id}`;
  const outboxUrl = `${origin}/api/outbox/${id}`;

  async function rotate(role: "producer" | "consumer") {
    try {
      const { key } = await request("pipelines/" + id + "/rotate", { role });
      setCredentials({ ...keys, [role]: key });
      setConfirm("");
      setMessage(
        role === "producer"
          ? "Source key replaced. Update your webhook sender before sending more events."
          : "Destination key replaced. Restart your relay with the new DRIFTGUARD_CONSUMER_KEY.",
      );
    } catch (e) {
      setMessage((e as Error).message);
    }
  }

  return (
    <section
      className="connection mb-5 rounded-[var(--panel)] border border-[var(--rule)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-soft)]"
      aria-labelledby="connection-details-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--rule)] pb-4">
        <div>
          <span className="eyebrow">Pipeline Integration</span>
          <h2
            id="connection-details-heading"
            className="mt-1 font-[family-name:var(--font-display)] text-xl font-bold text-[var(--ink)]"
          >
            Connection details
          </h2>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Save newly issued keys before leaving this page. Each bearer token
            grants access only to this pipeline and role.
          </p>
        </div>
        <span className="status-pill verified">
          Pipeline ID · {id.slice(0, 8)}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-1 divide-y divide-[var(--rule)] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        {/* Source ingestion */}
        <div className="pb-5 lg:pr-6 lg:pb-0">
          <h3 className="flex items-center gap-2 font-[family-name:var(--font-display)] text-base font-semibold text-[var(--ink)]">
            <Send size={15} className="text-[var(--vermilion)]" />
            1. Connect your source
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            POST your JSON payload to this endpoint with{" "}
            <code className="rounded bg-[var(--bg-code)] px-1 py-0.5 font-mono text-[var(--ink)]">
              Content-Type: application/json
            </code>{" "}
            and an{" "}
            <code className="rounded bg-[var(--bg-code)] px-1 py-0.5 font-mono text-[var(--ink)]">
              Authorization: Bearer &lt;source-key&gt;
            </code>{" "}
            header.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <code className="min-w-0 flex-1 overflow-x-auto rounded-[var(--control)] border border-[var(--rule)] bg-[var(--bg-code)] px-2.5 py-2 font-mono text-xs text-[var(--ink)]">
              {webhookUrl}
            </code>
            <CopyButton value={webhookUrl} label="Copy webhook URL" />
          </div>
        </div>

        {/* Destination relay */}
        <div className="pt-5 lg:pl-6 lg:pt-0">
          <h3 className="flex items-center gap-2 font-[family-name:var(--font-display)] text-base font-semibold text-[var(--ink)]">
            <Terminal size={15} className="text-[var(--verified)]" />
            2. Connect your destination
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            Download the relay and run it where it can reach your receiver.
            Set{" "}
            <code className="rounded bg-[var(--bg-code)] px-1 py-0.5 font-mono text-[var(--ink)]">
              DRIFTGUARD_OUTBOX
            </code>
            ,{" "}
            <code className="rounded bg-[var(--bg-code)] px-1 py-0.5 font-mono text-[var(--ink)]">
              DRIFTGUARD_CONSUMER_KEY
            </code>
            , and{" "}
            <code className="rounded bg-[var(--bg-code)] px-1 py-0.5 font-mono text-[var(--ink)]">
              DESTINATION_URL
            </code>
            , then run{" "}
            <code className="rounded bg-[var(--bg-code)] px-1 py-0.5 font-mono text-[var(--ink)]">
              node driftguard-relay.mjs
            </code>{" "}
            (Node.js 22+).
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 overflow-x-auto rounded-[var(--control)] border border-[var(--rule)] bg-[var(--bg-code)] px-2.5 py-2 font-mono text-xs text-[var(--ink)]">
              {outboxUrl}
            </code>
            <CopyButton value={outboxUrl} label="Copy outbox URL" />
            <a
              className="button shrink-0 px-2.5 py-1.5 text-xs font-mono"
              href="/driftguard-relay.mjs"
              download
            >
              <Download size={13} />
              Download relay
            </a>
          </div>
        </div>
      </div>

      {/* Key rotation controls */}
      <div className="mt-5 grid grid-cols-1 divide-y divide-[var(--rule)] border-t border-[var(--rule)] pt-4 md:grid-cols-2 md:divide-x md:divide-y-0">
        {(["producer", "consumer"] as const).map((role, index) => {
          const roleLabel = role === "producer" ? "Source" : "Destination";
          const value = keys[role];
          return (
            <div
              key={role}
              className={
                index === 0 ? "pb-4 md:pr-6 md:pb-0" : "pt-4 md:pl-6 md:pt-0"
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor={`key-${role}-${id}`}
                  className="m-0 flex items-center gap-1.5 font-mono text-xs font-semibold text-[var(--ink)]"
                >
                  <KeyRound size={13} className="text-[var(--ink-secondary)]" />
                  {roleLabel} key
                </label>
                <button
                  type="button"
                  onClick={() =>
                    confirm === role ? rotate(role) : setConfirm(role)
                  }
                  className={
                    confirm === role
                      ? "btn-vermilion px-2.5 py-1 text-xs"
                      : "px-2.5 py-1 text-xs"
                  }
                >
                  <RefreshCw size={12} />
                  {confirm === role
                    ? "Confirm replacement and invalidate old key"
                    : "Replace key"}
                </button>
              </div>
              {value ? (
                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    id={`key-${role}-${id}`}
                    readOnly
                    value={value}
                    onFocus={(e) => e.target.select()}
                    className="m-0 min-w-0 flex-1 bg-[var(--bg-code)] px-2.5 py-1.5 font-mono text-xs text-[var(--ink)]"
                  />
                  <CopyButton
                    value={value}
                    label={`Copy ${roleLabel.toLowerCase()} key`}
                  />
                </div>
              ) : (
                <p className="mt-2 text-xs text-[var(--ink-muted)]">
                  Shown only when created or rotated. Replace key to issue a new
                  token.
                </p>
              )}
              {confirm === role && (
                <button
                  type="button"
                  onClick={() => setConfirm("")}
                  className="mt-2 px-2 py-1 text-xs"
                >
                  Cancel rotation
                </button>
              )}
            </div>
          );
        })}
      </div>

      {message && (
        <p
          role="status"
          className="mt-4 rounded-[var(--control)] border border-[var(--rule-strong)] bg-[var(--bg-paper-alt)] px-3 py-2 font-mono text-xs text-[var(--ink)]"
        >
          {message}
        </p>
      )}
    </section>
  );
}
