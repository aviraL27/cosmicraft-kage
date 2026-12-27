import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { test } from "node:test";

async function findFreePort() {
  const probe = createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

async function stopProcess(proc) {
  if (proc && proc.exitCode === null && proc.signalCode === null) {
    const exited = once(proc, "exit");
    proc.kill();
    await exited;
  }
}

test("end-to-end DriftGuard smoke flow", { timeout: 60000 }, async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "driftguard-smoke-"));
  const port = await findFreePort();
  const base = `http://127.0.0.1:${port}`;
  const received = [];

  const sink = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    received.push({
      idempotencyKey: req.headers["idempotency-key"],
      payload: JSON.parse(raw),
    });
    res.writeHead(204).end();
  });
  sink.listen(0, "127.0.0.1");
  await once(sink, "listening");

  let server;
  let relay;

  async function api(path, body, credential = "") {
    const headers = { "Content-Type": "application/json" };
    if (credential.startsWith("driftguard_session="))
      headers.Cookie = credential;
    else if (credential) headers.Authorization = `Bearer ${credential}`;
    const res = await fetch(`${base}/api/${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    return {
      status: res.status,
      data,
      cookie: res.headers.get("set-cookie")?.split(";")[0],
      headers: res.headers,
    };
  }

  t.after(async () => {
    await stopProcess(relay);
    await stopProcess(server);
    await new Promise((resolve) => sink.close(resolve));
    await rm(dir, { recursive: true, force: true });
  });

  server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      String(port),
    ],
    {
      stdio: "ignore",
      env: {
        ...process.env,
        DRIFTGUARD_DB: join(dir, "smoke.db"),
        OPENAI_API_KEY: "",
      },
    },
  );

  let ready = false;
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`${base}/api/workspace`)).ok) {
        ready = true;
        break;
      }
    } catch {}
    await wait(100);
  }
  assert.ok(ready, "isolated smoke test server did not start");

  const sample = {
    order_id: "ord_1001",
    customer_email: "alice@example.test",
    amount_cents: 4900,
  };
  const drifted = {
    order_id: "ord_1002",
    buyer_email: "bob@example.test",
    amount_cents: 7500,
  };

  let cookie;
  let pipe;
  let validEvent;
  let driftedEvent;
  let incident;

  await t.test("1. create workspace", async () => {
    const res = await api("workspace/create", {});
    assert.equal(res.status, 200);
    assert.ok(res.cookie, "expected session cookie");
    assert.ok(res.data.key, "expected workspace recovery key");
    cookie = res.cookie;
  });

  await t.test("2. connect pipeline from known-good JSON", async () => {
    const res = await api(
      "pipelines",
      { source: "Stripe Orders", target: "Billing Consumer", sample },
      cookie,
    );
    assert.equal(res.status, 201);
    pipe = res.data;
    assert.ok(pipe.id);
    assert.ok(pipe.producer);
    assert.ok(pipe.consumer);
  });

  await t.test("3. send valid webhook", async () => {
    const res = await api(`webhooks/${pipe.id}`, sample, pipe.producer);
    assert.equal(res.status, 202);
    assert.equal(res.data.status, "ready");
    assert.deepEqual(res.data.errors, []);
    validEvent = res.data;
  });

  await t.test("4. send drifted webhook (field rename)", async () => {
    const res = await api(`webhooks/${pipe.id}`, drifted, pipe.producer);
    assert.equal(res.status, 202);
    driftedEvent = res.data;
  });

  await t.test("5. verify drifted event is quarantined", async () => {
    assert.equal(driftedEvent.status, "quarantined");
    assert.ok(driftedEvent.errors.length > 0);
    const [state] = (await api("pipelines", undefined, cookie)).data;
    const stored = state.events.find((e) => e.id === driftedEvent.id);
    assert.equal(stored.status, "quarantined");
    assert.ok(state.incident, "expected open incident");
    incident = state.incident;
  });

  await t.test("6. diagnose and check deterministic dry-run proof", async () => {
    const diag = await api(
      `incidents/${incident.id}/diagnose`,
      { revision: incident.revision },
      cookie,
    );
    assert.equal(diag.status, 200);
    const [state] = (await api("pipelines", undefined, cookie)).data;
    incident = state.incident;
    assert.ok(incident.patch.length > 0, "expected synthesized patch op(s)");
    assert.equal(incident.proof.length, 1);
    assert.equal(incident.proof[0].id, driftedEvent.id);
    assert.deepEqual(incident.proof[0].errors, []);
    assert.equal(
      incident.proof[0].output.customer_email,
      drifted.buyer_email,
    );
  });

  await t.test("7. approve repair", async () => {
    const res = await api(
      `incidents/${incident.id}/approve`,
      { revision: incident.revision },
      cookie,
    );
    assert.equal(res.status, 200);
    assert.equal(res.data.incident, incident.id);
  });

  await t.test(
    "8. verify repaired event is ready (not falsely delivered)",
    async () => {
      const [state] = (await api("pipelines", undefined, cookie)).data;
      assert.equal(state.incident, null);
      const repaired = state.events.find((e) => e.id === driftedEvent.id);
      assert.equal(repaired.status, "ready");
      assert.equal(repaired.repaired, true);
      assert.notEqual(repaired.status, "delivered");
    },
  );

  await t.test("9. relay fetch and acknowledge", async () => {
    relay = spawn(process.execPath, ["public/driftguard-relay.mjs"], {
      stdio: "ignore",
      env: {
        ...process.env,
        DRIFTGUARD_OUTBOX: `${base}/api/outbox/${pipe.id}`,
        DRIFTGUARD_CONSUMER_KEY: pipe.consumer,
        DESTINATION_URL: `http://127.0.0.1:${sink.address().port}`,
        DESTINATION_TOKEN: "",
      },
    });
    let bothReceived = false;
    for (let i = 0; i < 120; i++) {
      if (received.length >= 2) {
        bothReceived = true;
        break;
      }
      await wait(100);
    }
    assert.ok(bothReceived, "relay did not deliver both events to sink");
    const keys = new Set(received.map((m) => m.idempotencyKey));
    assert.ok(keys.has(validEvent.id));
    assert.ok(keys.has(driftedEvent.id));
    const repairedDelivery = received.find(
      (m) => m.idempotencyKey === driftedEvent.id,
    );
    assert.equal(
      repairedDelivery.payload.customer_email,
      drifted.buyer_email,
    );
  });

  await t.test("10. verify events are delivered", async () => {
    let allDelivered = false;
    for (let i = 0; i < 50; i++) {
      const [state] = (await api("pipelines", undefined, cookie)).data;
      const a = state.events.find((e) => e.id === validEvent.id);
      const b = state.events.find((e) => e.id === driftedEvent.id);
      if (a.status === "delivered" && b.status === "delivered") {
        allDelivered = true;
        break;
      }
      await wait(100);
    }
    assert.ok(allDelivered, "expected both events to transition to delivered");
  });

  await t.test("11. export audit packet", async () => {
    const res = await api(`incidents/${incident.id}/audit`, undefined, cookie);
    assert.equal(res.status, 200);
    assert.equal(res.data.incident, incident.id);
    assert.ok(
      res.headers.get("content-disposition")?.includes("attachment"),
      "expected attachment Content-Disposition header",
    );
    assert.equal(res.data.inputs.length, 1);
    assert.equal(res.data.inputs[0].id, driftedEvent.id);
    assert.equal(res.data.proof.length, 1);
    assert.deepEqual(res.data.proof[0].errors, []);
    assert.ok(Array.isArray(res.data.patch) && res.data.patch.length > 0);
  });
});
