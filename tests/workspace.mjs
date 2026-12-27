import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { test } from "node:test";

test(
  "independent workspaces, drift repair, durable outbox and relay delivery",
  { timeout: 60000 },
  async () => {
    const dir = await mkdtemp(join(tmpdir(), "driftguard-"));
    const messages = [];
    const sink = createServer(async (req, res) => {
      let data = "";
      for await (const chunk of req) data += chunk;
      messages.push({
        payload: JSON.parse(data),
        id: req.headers["idempotency-key"],
      });
      res.writeHead(204).end();
    });
    sink.listen(0, "127.0.0.1");
    await once(sink, "listening");
    const portProbe = createServer();
    portProbe.listen(0, "127.0.0.1");
    await once(portProbe, "listening");
    const port = portProbe.address().port;
    await new Promise((r) => portProbe.close(r));
    const base = "http://127.0.0.1:" + port;
    let server, relay;
    async function start() {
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
            DRIFTGUARD_DB: join(dir, "state.db"),
            OPENAI_API_KEY: "",
          },
        },
      );
      for (let i = 0; i < 100; i++) {
        try {
          if ((await fetch(base + "/api/workspace")).ok) return;
        } catch {}
        await wait(100);
      }
      throw new Error("Test server startup failed");
    }
    async function stop(process) {
      if (process && process.exitCode === null && process.signalCode === null) {
        const stopped = once(process, "exit");
        process.kill();
        await stopped;
      }
    }
    async function api(path, body, credential = "") {
      const headers = { "Content-Type": "application/json" };
      if (credential.startsWith("driftguard_session="))
        headers.Cookie = credential;
      else if (credential) headers.Authorization = "Bearer " + credential;
      const res = await fetch(base + "/api/" + path, {
        headers,
        method: body === undefined ? "GET" : "POST",
        body: JSON.stringify(body),
      });
      return {
        status: res.status,
        data: await res.json(),
        cookie: res.headers.get("set-cookie")?.split(";")[0],
      };
    }
    try {
      await start();
      const a = await api("workspace/create", {}),
        b = await api("workspace/create", {});
      assert.ok(a.cookie);
      assert.ok(a.data.key);
      assert.deepEqual((await api("pipelines", undefined, a.cookie)).data, []);
      const sample = {
        order: { customer_email: "person@example.test" },
        quantity: 42,
      };
      const pipe = (
        await api(
          "pipelines",
          { source: "User source", target: "User receiver", sample },
          a.cookie,
        )
      ).data;
      const source = "webhooks/" + pipe.id,
        outbox = "outbox/" + pipe.id;
      const drift = {
        buyer: { email: "different@example.test" },
        quantity: "21",
      };
      assert.equal((await api(source, drift, pipe.consumer)).status, 401);
      assert.equal(
        (await api(outbox + "/claim", {}, pipe.producer)).status,
        401,
      );
      assert.deepEqual((await api("pipelines", undefined, b.cookie)).data, []);
      const sent = await api(source, drift, pipe.producer);
      assert.equal(sent.data.status, "quarantined");
      const [state] = (await api("pipelines", undefined, a.cookie)).data;
      const inc = state.incident,
        route = "incidents/" + inc.id;
      assert.deepEqual(inc.proof[0].errors, []);
      assert.equal(inc.proof[0].output.order.customer_email, drift.buyer.email);
      assert.equal(
        (await api(route + "/approve", { revision: inc.revision }, b.cookie))
          .status,
        404,
      );
      assert.equal(
        (await api(route + "/approve", { revision: 0 }, a.cookie)).status,
        409,
      );
      assert.equal(
        (await api(route + "/approve", { revision: inc.revision }, a.cookie))
          .status,
        200,
      );
      assert.equal(
        (await api(route + "/audit", undefined, b.cookie)).status,
        404,
      );
      await stop(server);
      await start();
      const restored = await api("workspace/open", { key: a.data.key });
      assert.equal(restored.status, 200);
      assert.equal(
        (await api("pipelines", undefined, restored.cookie)).data[0].events[0]
          .status,
        "ready",
      );
      relay = spawn(process.execPath, ["public/driftguard-relay.mjs"], {
        stdio: "ignore",
        env: {
          ...process.env,
          DRIFTGUARD_OUTBOX: base + "/api/" + outbox,
          DRIFTGUARD_CONSUMER_KEY: pipe.consumer,
          DESTINATION_URL: "http://127.0.0.1:" + sink.address().port,
          DESTINATION_TOKEN: "",
        },
      });
      let delivered = false;
      for (let i = 0; i < 100; i++) {
        const [p] = (await api("pipelines", undefined, a.cookie)).data;
        if (p.events[0].status === "delivered") {
          delivered = true;
          break;
        }
        await wait(100);
      }
      assert.ok(delivered);
      assert.equal(messages.length, 1);
      assert.equal(messages[0].id, sent.data.id);
      assert.equal(messages[0].payload.quantity, 21);
      assert.equal(
        (await api(source, drift, pipe.producer)).data.status,
        "ready",
      );
      const rotated = await api(
        "pipelines/" + pipe.id + "/rotate",
        { role: "producer" },
        a.cookie,
      );
      assert.ok(rotated.data.key);
      assert.equal((await api(source, sample, pipe.producer)).status, 401);
      assert.equal((await api(source, sample, rotated.data.key)).status, 202);
    } finally {
      await stop(relay);
      await stop(server);
      await new Promise((r) => sink.close(r));
      await rm(dir, { recursive: true, force: true });
    }
  },
);
