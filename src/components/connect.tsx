"use client";
import { useState } from "react";
import { request } from "./request";
export type Credentials = { id: string; producer?: string; consumer?: string };
export function WorkspaceAccess({
  onOpen,
}: {
  onOpen: (key?: string) => void;
}) {
  const [key, setKey] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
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
    <section className="setup">
      <h1>Your webhook workspace</h1>
      <p>
        Create a workspace for your pipelines, or reopen one with its recovery
        key.
      </p>
      <button className="primary" disabled={busy} onClick={() => enter(true)}>
        Create workspace
      </button>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void enter(false);
        }}
      >
        <label>
          Existing workspace key
          <input
            type="password"
            required
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
        </label>
        <button disabled={busy}>Open workspace</button>
      </form>
      <p role="status">{message}</p>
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
  const [source, setSource] = useState(""),
    [target, setTarget] = useState(""),
    [sample, setSample] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <section className="setup">
      <h2>Connect a pipeline</h2>
      <p>
        Paste one known-good JSON object from your source. Its field paths and
        types become the required contract. The sample itself is discarded.
      </p>
      <form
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
          } catch (e) {
            setMessage((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Source name
          <input
            required
            maxLength={80}
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />
        </label>
        <label>
          Destination name
          <input
            required
            maxLength={80}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </label>
        <label>
          Known-good JSON payload
          <textarea
            required
            value={sample}
            onChange={(e) => setSample(e.target.value)}
          />
        </label>
        <button className="primary" disabled={busy}>
          Create pipeline
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </form>
      <p role="status">{message}</p>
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
  const [message, setMessage] = useState(""),
    [confirm, setConfirm] = useState("");
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const keys = credentials?.id === id ? credentials : { id };
  async function rotate(role: "producer" | "consumer") {
    try {
      const { key } = await request("pipelines/" + id + "/rotate", { role });
      setCredentials({ ...keys, [role]: key });
      setConfirm("");
      setMessage("Update your integration with the replacement key.");
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  return (
    <section className="setup connection">
      <h2>Connection details</h2>
      <p>
        Save newly issued keys before leaving this page. Each key grants access
        to just this pipeline and role.
      </p>
      <h3>1. Connect your source</h3>
      <p>
        POST your JSON to this URL with Content-Type application/json and an
        Authorization header containing Bearer followed by your source key.
      </p>
      <code>
        {origin}/api/webhooks/{id}
      </code>
      <h3>2. Connect your destination</h3>
      <p>
        Download the relay and run it on a machine that can reach your
        destination. Set DRIFTGUARD_OUTBOX to the URL below,
        DRIFTGUARD_CONSUMER_KEY to your destination key, and DESTINATION_URL to
        your receiving HTTP endpoint. Then run{" "}
        <code>node driftguard-relay.mjs</code> with Node.js 22 or newer.
      </p>
      <code>
        {origin}/api/outbox/{id}
      </code>{" "}
      <a className="button" href="/driftguard-relay.mjs" download>
        Download relay
      </a>
      {(["producer", "consumer"] as const).map((role) => (
        <div key={role}>
          <label>
            {role === "producer" ? "Source" : "Destination"} key
            {keys[role] && (
              <input
                readOnly
                value={keys[role]}
                onFocus={(e) => e.target.select()}
              />
            )}
          </label>
          <button
            onClick={() => (confirm === role ? rotate(role) : setConfirm(role))}
          >
            {confirm === role
              ? "Confirm replacement and invalidate old key"
              : "Replace key"}
          </button>
        </div>
      ))}
      <p role="status">{message}</p>
    </section>
  );
}
