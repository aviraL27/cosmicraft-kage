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

test("DriftGuard edge cases", { timeout: 90000 }, async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "driftguard-edge-"));
  const port = await findFreePort();
  const base = `http://127.0.0.1:${port}`;
  const dbPath = join(dir, "edge.db");

  let server;
  let failingRelay;

  const failingSink = createServer(async (req, res) => {
    for await (const _ of req) {
      // drain request body
    }
    res.writeHead(500, { "Content-Type": "text/plain" }).end("sink down");
  });
  failingSink.listen(0, "127.0.0.1");
  await once(failingSink, "listening");

  async function startServer() {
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
          DRIFTGUARD_DB: dbPath,
          OPENAI_API_KEY: "",
        },
      },
    );
    for (let i = 0; i < 100; i++) {
      try {
        if ((await fetch(`${base}/api/workspace`)).ok) return;
      } catch {}
      await wait(100);
    }
    throw new Error("Test server startup failed");
  }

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
    };
  }

  async function rawPost(path, rawBody, credential = "") {
    const headers = { "Content-Type": "application/json" };
    if (credential.startsWith("driftguard_session="))
      headers.Cookie = credential;
    else if (credential) headers.Authorization = `Bearer ${credential}`;
    const res = await fetch(`${base}/api/${path}`, {
      method: "POST",
      headers,
      body: rawBody,
    });
    return { status: res.status, data: await res.json() };
  }

  t.after(async () => {
    await stopProcess(failingRelay);
    await stopProcess(server);
    await new Promise((resolve) => failingSink.close(resolve));
    await rm(dir, { recursive: true, force: true });
  });

  await startServer();

  const wsA = await api("workspace/create", {});
  const wsB = await api("workspace/create", {});
  assert.ok(wsA.cookie && wsA.data.key);
  assert.ok(wsB.cookie && wsB.data.key);

  const sample = {
    order_id: "ord_base",
    customer_email: "base@example.test",
    amount_cents: 4900,
  };
  const pipe = (
    await api(
      "pipelines",
      { source: "Orders API", target: "Fulfillment", sample },
      wsA.cookie,
    )
  ).data;

  await t.test(
    "1. empty/fresh workspace returns empty queues (zero fake events)",
    async () => {
      const fresh = await api("workspace/create", {});
      assert.equal(fresh.status, 200);
      const pipelines = await api("pipelines", undefined, fresh.cookie);
      assert.equal(pipelines.status, 200);
      assert.deepEqual(pipelines.data, []);
    },
  );

  await t.test("2. missing or wrong Bearer token rejected (401)", async () => {
    assert.equal(
      (await api(`webhooks/${pipe.id}`, sample, "")).status,
      401,
    );
    assert.equal(
      (await api(`webhooks/${pipe.id}`, sample, "wrong-token")).status,
      401,
    );
    assert.equal(
      (await api(`webhooks/${pipe.id}`, sample, pipe.consumer)).status,
      401,
    );
    assert.equal(
      (await api(`outbox/${pipe.id}/claim`, {}, "")).status,
      401,
    );
    assert.equal(
      (await api(`outbox/${pipe.id}/claim`, {}, pipe.producer)).status,
      401,
    );
  });

  await t.test(
    "3. malformed JSON / empty body rejected cleanly (400) without crashing",
    async () => {
      const badWebhook = await rawPost(
        `webhooks/${pipe.id}`,
        "{not-valid-json",
        pipe.producer,
      );
      assert.equal(badWebhook.status, 400);

      const arrayWebhook = await rawPost(
        `webhooks/${pipe.id}`,
        "[]",
        pipe.producer,
      );
      assert.equal(arrayWebhook.status, 400);

      const badPipeline = await rawPost("pipelines", "{broken", wsA.cookie);
      assert.equal(badPipeline.status, 400);

      const emptyPipeline = await rawPost("pipelines", "", wsA.cookie);
      assert.equal(emptyPipeline.status, 400);

      // Server remains healthy after malformed requests
      const health = await api("workspace", undefined, wsA.cookie);
      assert.equal(health.status, 200);
    },
  );

  let driftedIds = [];
  let incident;

  await t.test(
    "4. nested object move drift & type-shift drift synthesized cleanly",
    async () => {
      const drifted1 = {
        order_id: "ord_nested_1",
        buyer: { contact: { email: "nested1@example.test" } },
        amount_cents: "4900",
      };
      const res = await api(`webhooks/${pipe.id}`, drifted1, pipe.producer);
      assert.equal(res.status, 202);
      assert.equal(res.data.status, "quarantined");
      driftedIds.push(res.data.id);

      const [state] = (await api("pipelines", undefined, wsA.cookie)).data;
      incident = state.incident;
      assert.ok(incident, "expected incident for nested + type-shift drift");
      const proof = incident.proof.find((p) => p.id === res.data.id);
      assert.ok(proof);
      assert.deepEqual(proof.errors, []);
      assert.equal(proof.output.customer_email, "nested1@example.test");
      assert.equal(proof.output.amount_cents, 4900);
      assert.equal(typeof proof.output.amount_cents, "number");
    },
  );

  await t.test(
    "4b. camelCase rename drift (customer_email -> customerEmail) synthesized deterministically",
    async () => {
      const camelPipe = (
        await api(
          "pipelines",
          { source: "Camel API", target: "CRM", sample },
          wsA.cookie,
        )
      ).data;
      const camelEvent = {
        orderId: "ord_camel_1",
        customerEmail: "camel@example.test",
        amountCents: "3500",
      };
      const res = await api(
        `webhooks/${camelPipe.id}`,
        camelEvent,
        camelPipe.producer,
      );
      assert.equal(res.status, 202);
      assert.equal(res.data.status, "quarantined");

      const all = (await api("pipelines", undefined, wsA.cookie)).data;
      const state = all.find((p) => p.id === camelPipe.id);
      assert.ok(state?.incident, "expected incident for camelCase drift");
      const proof = state.incident.proof.find((p) => p.id === res.data.id);
      assert.ok(proof);
      assert.deepEqual(proof.errors, []);
      assert.equal(proof.output.order_id, "ord_camel_1");
      assert.equal(proof.output.customer_email, "camel@example.test");
      assert.equal(proof.output.amount_cents, 3500);
    },
  );

  await t.test(
    "5. multiple quarantined events in one incident all verified before approval",
    async () => {
      const drifted2 = {
        order_id: "ord_nested_2",
        buyer: { contact: { email: "nested2@example.test" } },
        amount_cents: "8200",
      };
      const res = await api(`webhooks/${pipe.id}`, drifted2, pipe.producer);
      assert.equal(res.status, 202);
      assert.equal(res.data.status, "quarantined");
      driftedIds.push(res.data.id);

      const [state] = (await api("pipelines", undefined, wsA.cookie)).data;
      incident = state.incident;
      assert.equal(incident.proof.length, 2);
      for (const id of driftedIds) {
        const row = incident.proof.find((p) => p.id === id);
        assert.ok(row, `missing proof row for ${id}`);
        assert.deepEqual(row.errors, []);
      }
    },
  );

  await t.test(
    "6. invalid human-edited patch does not corrupt pipeline or bypass verification",
    async () => {
      const before = (await api("pipelines", undefined, wsA.cookie)).data[0];

      // Structurally invalid / unsafe patch (prototype pollution key)
      const protoRes = await api(
        `incidents/${incident.id}/diagnose`,
        {
          revision: incident.revision,
          patch: [
            { to: "/customer_email", from: ["__proto__"], kind: "copy" },
          ],
        },
        wsA.cookie,
      );
      assert.equal(protoRes.status, 400);

      // Unknown target field
      const unknownFieldRes = await api(
        `incidents/${incident.id}/diagnose`,
        {
          revision: incident.revision,
          patch: [{ to: "nonexistent", from: ["x"], kind: "copy" }],
        },
        wsA.cookie,
      );
      assert.equal(unknownFieldRes.status, 400);

      // Pipeline/incident revision unchanged after rejected patches
      const mid = (await api("pipelines", undefined, wsA.cookie)).data[0];
      assert.equal(mid.incident.revision, before.incident.revision);
      assert.deepEqual(mid.patches, []);

      // Syntactically valid patch that fails schema verification cannot be approved
      const ineffectiveRes = await api(
        `incidents/${incident.id}/diagnose`,
        {
          revision: mid.incident.revision,
          patch: [
            {
              to: "/customer_email",
              from: ["buyer", "contact", "missing"],
              kind: "copy",
            },
          ],
        },
        wsA.cookie,
      );
      assert.equal(ineffectiveRes.status, 200);
      const broken = (await api("pipelines", undefined, wsA.cookie)).data[0];
      assert.ok(broken.incident.proof.some((row) => row.errors.length > 0));

      const blockedApprove = await api(
        `incidents/${incident.id}/approve`,
        { revision: broken.incident.revision },
        wsA.cookie,
      );
      assert.equal(blockedApprove.status, 409);

      // Restore valid deterministic diagnosis for subsequent checks
      const restored = await api(
        `incidents/${incident.id}/diagnose`,
        { revision: broken.incident.revision },
        wsA.cookie,
      );
      assert.equal(restored.status, 200);
      const after = (await api("pipelines", undefined, wsA.cookie)).data[0];
      incident = after.incident;
      assert.equal(incident.proof.length, 2);
      assert.ok(incident.proof.every((row) => row.errors.length === 0));
    },
  );

  await t.test("7. stale revision conflict rejected (409)", async () => {
    const staleRev = incident.revision - 1;
    assert.equal(
      (
        await api(
          `incidents/${incident.id}/approve`,
          { revision: staleRev },
          wsA.cookie,
        )
      ).status,
      409,
    );
    assert.equal(
      (
        await api(
          `incidents/${incident.id}/diagnose`,
          { revision: staleRev },
          wsA.cookie,
        )
      ).status,
      409,
    );
  });

  await t.test("8. cross-workspace isolation (404)", async () => {
    assert.deepEqual((await api("pipelines", undefined, wsB.cookie)).data, []);
    assert.equal(
      (
        await api(
          `incidents/${incident.id}/diagnose`,
          { revision: incident.revision },
          wsB.cookie,
        )
      ).status,
      404,
    );
    assert.equal(
      (
        await api(
          `incidents/${incident.id}/approve`,
          { revision: incident.revision },
          wsB.cookie,
        )
      ).status,
      404,
    );
    assert.equal(
      (await api(`incidents/${incident.id}/audit`, undefined, wsB.cookie))
        .status,
      404,
    );
  });

  await t.test(
    "9. double-approve / duplicate action handled safely",
    async () => {
      const first = await api(
        `incidents/${incident.id}/approve`,
        { revision: incident.revision },
        wsA.cookie,
      );
      assert.equal(first.status, 200);

      const second = await api(
        `incidents/${incident.id}/approve`,
        { revision: incident.revision },
        wsA.cookie,
      );
      assert.equal(second.status, 404);
    },
  );

  await t.test(
    "10. producer key rotation invalidates old key while new key works",
    async () => {
      const rotated = await api(
        `pipelines/${pipe.id}/rotate`,
        { role: "producer" },
        wsA.cookie,
      );
      assert.equal(rotated.status, 200);
      assert.ok(rotated.data.key && rotated.data.key !== pipe.producer);

      assert.equal(
        (await api(`webhooks/${pipe.id}`, sample, pipe.producer)).status,
        401,
      );
      const validWithNew = await api(
        `webhooks/${pipe.id}`,
        sample,
        rotated.data.key,
      );
      assert.equal(validWithNew.status, 202);
      assert.equal(validWithNew.data.status, "ready");
    },
  );

  await t.test(
    "11. failed/unacknowledged relay delivery stays ready (never falsely delivered)",
    async () => {
      const claimed = await api(`outbox/${pipe.id}/claim`, {}, pipe.consumer);
      assert.equal(claimed.status, 200);
      assert.ok(claimed.data.event, "expected leased ready event");

      // Wrong receipt cannot acknowledge delivery
      const badAck = await api(
        `outbox/${pipe.id}/ack`,
        { id: claimed.data.event.id, receipt: "wrong-receipt" },
        pipe.consumer,
      );
      assert.equal(badAck.status, 409);

      const [afterBadAck] = (await api("pipelines", undefined, wsA.cookie))
        .data;
      const target = afterBadAck.events.find(
        (e) => e.id === claimed.data.event.id,
      );
      assert.equal(target.status, "ready");

      // Run actual relay against a failing (500) sink — events remain ready
      failingRelay = spawn(process.execPath, ["public/driftguard-relay.mjs"], {
        stdio: "ignore",
        env: {
          ...process.env,
          DRIFTGUARD_OUTBOX: `${base}/api/outbox/${pipe.id}`,
          DRIFTGUARD_CONSUMER_KEY: pipe.consumer,
          DESTINATION_URL: `http://127.0.0.1:${failingSink.address().port}`,
          DESTINATION_TOKEN: "",
        },
      });
      await wait(1200);
      await stopProcess(failingRelay);
      failingRelay = null;

      const [afterFail] = (await api("pipelines", undefined, wsA.cookie)).data;
      assert.ok(
        afterFail.events.every((e) => e.status === "ready"),
        "expected all events to stay ready when sink fails or ack is missing",
      );
    },
  );

  await t.test("12. persistence across server restart (SQLite)", async () => {
    await stopProcess(server);
    server = null;
    await startServer();

    const reopened = await api("workspace/open", { key: wsA.data.key });
    assert.equal(reopened.status, 200);
    assert.ok(reopened.cookie);

    const [state] = (await api("pipelines", undefined, reopened.cookie)).data;
    assert.equal(state.id, pipe.id);
    assert.equal(state.incident, null);
    assert.equal(state.audits.length, 1);
    assert.equal(state.audits[0].incident, incident.id);
    for (const id of driftedIds) {
      const ev = state.events.find((e) => e.id === id);
      assert.ok(ev, `missing event ${id} after restart`);
      assert.equal(ev.status, "ready");
      assert.equal(ev.repaired, true);
    }
  });
});
