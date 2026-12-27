import { object, type Field, type Payload, type Schema } from "./schema";

export const safeKey = (key: string) =>
  key.length > 0 && !["__proto__", "constructor", "prototype"].includes(key);
export function targetPath(key: string) {
  return key.startsWith("/")
    ? key
        .slice(1)
        .split("/")
        .map((k) => k.replace(/~1/g, "/").replace(/~0/g, "~"))
    : [key];
}
export function at(input: Payload, path: string[]) {
  let value: unknown = input;
  for (const key of path) {
    if (!object(value) || !Object.hasOwn(value, key)) return undefined;
    value = value[key];
  }
  return value;
}
export function assign(out: Payload, path: string[], value: unknown) {
  let parent = out;
  for (const key of path.slice(0, -1)) {
    if (parent[key] !== undefined && !object(parent[key])) return;
    parent[key] = { ...(parent[key] as Payload | undefined) };
    parent = parent[key] as Payload;
  }
  parent[path[path.length - 1]] = value;
}
export function infer(sample: unknown): Schema {
  if (!object(sample) || !Object.keys(sample).length)
    throw new Error("Provide a non-empty JSON object from your source");
  const schema: Schema = {};
  function visit(value: unknown, path: string[]) {
    if (path.length > 16 || Object.keys(schema).length >= 128)
      throw new Error("Contract exceeds 128 fields or 16 levels");
    if (object(value) && Object.keys(value).length) {
      for (const [key, v] of Object.entries(value)) {
        if (!safeKey(key))
          throw new Error("Unsupported field name in contract");
        visit(v, [...path, key]);
      }
      return;
    }
    const type =
      value === null
        ? "null"
        : Array.isArray(value)
          ? "array"
          : (typeof value as Field["type"]);
    schema[
      "/" +
        path.map((k) => k.replace(/~/g, "~0").replace(/\//g, "~1")).join("/")
    ] = { type };
  }
  visit(sample, []);
  return schema;
}
