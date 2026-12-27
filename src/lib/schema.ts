import { at, targetPath } from "./contract";
export type Payload = Record<string, unknown>;
export type Field = {
  type: "string" | "number" | "boolean" | "object" | "array" | "null";
  values?: string[];
  default?: string | number | boolean;
};
export type Schema = Record<string, Field>;

export function object(value: unknown): value is Payload {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
export function validate(input: Payload, schema: Schema) {
  return Object.entries(schema).flatMap(([key, spec]) => {
    const value = at(input, targetPath(key));
    if (value === undefined) return [key + " is missing"];
    const actual =
      value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
    if (actual !== spec.type) return [key + " must be " + spec.type];
    if (spec.values && !spec.values.includes(String(value)))
      return [key + " must be one of " + spec.values.join(", ")];
    return [];
  });
}
