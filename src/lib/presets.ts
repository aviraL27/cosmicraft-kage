import type { Payload, Schema } from "./schema";
export const specs: {
  id: string;
  source: string;
  target: string;
  schema: Schema;
  sample: Payload;
}[] = [
  {
    id: "stripe",
    source: "Stripe Billing",
    target: "HubSpot",
    sample: {
      customer_email: "mira@example.test",
      amount: 4900,
      currency: "usd",
    },
    schema: {
      customer_email: { type: "string" },
      amount: { type: "number" },
      currency: { type: "string", values: ["usd", "eur"] },
    },
  },
  {
    id: "shopify",
    source: "Shopify Orders",
    target: "ERP",
    sample: { order_reference: "SO-1842", quantity: 3, status: "paid" },
    schema: {
      order_reference: { type: "string" },
      quantity: { type: "number" },
      status: { type: "string", values: ["paid", "pending"] },
    },
  },
  {
    id: "auth",
    source: "Auth Events",
    target: "Analytics",
    sample: { user_email: "ari@example.test", verified: true, action: "login" },
    schema: {
      user_email: { type: "string" },
      verified: { type: "boolean" },
      action: { type: "string", values: ["login", "logout"] },
    },
  },
];
export const presets = ["rename", "nest", "type_shift", "combo"] as const;
export type Preset = (typeof presets)[number];
export function sampleFor(
  spec: (typeof specs)[number],
  preset?: Preset,
): Payload {
  const event = { ...spec.sample, event_id: crypto.randomUUID() } as Payload;
  const [name, typed, category] = Object.keys(spec.schema);
  const tail = name.split("_").at(-1)!;
  if (preset === "rename" || preset === "combo") {
    event[tail] = event[name];
    delete event[name];
  }
  if (preset === "nest") {
    event.buyer = { contact: { [tail]: event[name] } };
    delete event[name];
  }
  if (preset === "type_shift" || preset === "combo")
    event[typed] = String(event[typed]);
  if (preset === "combo")
    event[category] = String(event[category]).toUpperCase();
  return event;
}
