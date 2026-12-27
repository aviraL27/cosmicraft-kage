import { object, validate, type Payload, type Schema } from "./schema";
import { assign, at, targetPath } from "./contract";
export type Op = {
  to: string;
  from: string[];
  kind: "copy" | "number" | "boolean" | "lowercase" | "default";
};
const kinds = ["copy", "number", "boolean", "lowercase", "default"];
export function checkPatch(value: unknown, schema: Schema): value is Op[] {
  return (
    Array.isArray(value) &&
    value.length <= 64 &&
    value.every(
      (op) =>
        object(op) &&
        typeof op.to === "string" &&
        Object.hasOwn(schema, op.to) &&
        kinds.includes(String(op.kind)) &&
        Array.isArray(op.from) &&
        op.from.length <= 16 &&
        (op.kind === "default"
          ? op.from.length === 0 && schema[op.to].default !== undefined
          : op.from.length > 0) &&
        op.from.every(
          (key) =>
            typeof key === "string" &&
            !["__proto__", "prototype", "constructor"].includes(key),
        ),
    )
  );
}
export function apply(input: Payload, patch: Op[], schema: Schema) {
  const out = { ...input };
  for (const op of patch) {
    if (validateField(out, op.to, schema)) continue;
    let value: unknown = input;
    for (const key of op.from)
      value =
        object(value) && Object.hasOwn(value, key) ? value[key] : undefined;
    if (op.kind === "default") {
      if (at(out, targetPath(op.to)) === undefined)
        assign(out, targetPath(op.to), schema[op.to].default);
      continue;
    }
    if (
      op.kind === "number" &&
      typeof value === "string" &&
      value.trim() &&
      Number.isFinite(Number(value))
    )
      value = Number(value);
    if (op.kind === "boolean" && ["true", "false"].includes(String(value)))
      value = String(value) === "true";
    if (op.kind === "lowercase" && typeof value === "string")
      value = value.toLowerCase();
    if (value !== undefined) assign(out, targetPath(op.to), value);
  }
  return out;
}
function validateField(input: Payload, key: string, schema: Schema) {
  return validate(input, { [key]: schema[key] }).length === 0;
}
