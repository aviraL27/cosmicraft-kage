export type Payload = Record<string, unknown>;
export type Field = {
  type: "string" | "number" | "boolean";
  values?: string[];
  default?: string | number | boolean;
};
export type Schema = Record<string, Field>;

export function object(value: unknown): value is Payload {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
export function validate(input: Payload, schema: Schema) {
  return Object.entries(schema).flatMap(([key, spec]) => {
    const value = input[key];
    if (!Object.hasOwn(input, key)) return [key + " is missing"];
    if (typeof value !== spec.type) return [key + " must be " + spec.type];
    if (spec.values && !spec.values.includes(String(value)))
      return [key + " must be one of " + spec.values.join(", ")];
    return [];
  });
}
