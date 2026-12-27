import { object, validate, type Payload, type Schema } from "./schema";
import { type Op } from "./transform";
function paths(input: Payload, prefix: string[] = []): string[][] {
  if (prefix.length >= 16) return [];
  return Object.entries(input).flatMap(([key, value]) =>
    object(value) ? paths(value, [...prefix, key]) : [[...prefix, key]],
  );
}
export function synthesize(inputs: Payload[], schema: Schema): Op[] {
  const ops = new Map<string, Op>();
  for (const input of inputs)
    for (const [to, field] of Object.entries(schema)) {
      if (!validate(input, { [to]: field }).length) continue;
      const tokens = to.toLowerCase().split("_");
      const candidates = paths(input)
        .filter((path) => !Object.hasOwn(schema, path[0]) || path[0] === to)
        .map((from) => ({
          from,
          score:
            from.at(-1) === to
              ? 100
              : from
                  .at(-1)!
                  .toLowerCase()
                  .split("_")
                  .filter((t) => tokens.includes(t)).length,
        }))
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score);
      const best = candidates[0];
      if (best && best.score === candidates[1]?.score) continue;
      if (!best && field.default === undefined) continue;
      const kind = !best
        ? "default"
        : field.type !== "string"
          ? field.type
          : field.values
            ? "lowercase"
            : "copy";
      const op: Op = { to, from: best?.from ?? [], kind };
      ops.set(JSON.stringify(op), op);
    }
  return [...ops.values()];
}
