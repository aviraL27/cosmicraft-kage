// Start with Node.js 22+. Configuration is read from the environment.
import { setTimeout as sleep } from "node:timers/promises";
const {
  DRIFTGUARD_OUTBOX,
  DRIFTGUARD_CONSUMER_KEY,
  DESTINATION_URL,
  DESTINATION_TOKEN,
} = process.env;
if (!DRIFTGUARD_OUTBOX || !DRIFTGUARD_CONSUMER_KEY || !DESTINATION_URL) {
  console.error(
    "Set DRIFTGUARD_OUTBOX, DRIFTGUARD_CONSUMER_KEY and DESTINATION_URL.",
  );
  process.exit(1);
}
function endpoint(raw) {
  const url = new URL(raw);
  if (
    url.protocol !== "https:" &&
    !(
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    )
  )
    throw new Error("Use HTTPS or a loopback HTTP endpoint.");
  return url;
}
const outbox = endpoint(DRIFTGUARD_OUTBOX).href.replace(/\/$/, "");
const destination = endpoint(DESTINATION_URL);
async function post(url, headers, data) {
  const response = await fetch(url, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error("HTTP " + response.status);
  }
  return response;
}
const auth = { authorization: "Bearer " + DRIFTGUARD_CONSUMER_KEY };
console.log("Listening for validated events. Press Ctrl+C to stop.");
while (true) {
  try {
    const { event } = await (await post(outbox + "/claim", auth, {})).json();
    if (!event) {
      await sleep(2500);
      continue;
    }
    const headers = { "Idempotency-Key": event.id };
    if (DESTINATION_TOKEN)
      headers.Authorization = "Bearer " + DESTINATION_TOKEN;
    const response = await post(destination, headers, event.payload);
    await response.body?.cancel();
    const ack = await post(outbox + "/ack", auth, {
      id: event.id,
      receipt: event.receipt,
    });
    await ack.body?.cancel();
    console.log("Delivered", event.id);
  } catch (e) {
    console.error("Delivery attempt failed:", e.message);
    await sleep(5000);
  }
}
