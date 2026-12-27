import { object, validate, type Payload, type Schema } from "./schema";
import { type Op } from "./transform";
import { targetPath, safeKey } from "./contract";
function paths(input: Payload, prefix: string[] = []): string[][] {
  if (prefix.length >= 16) return [];
  return Object.entries(input)
    .filter(([key]) => safeKey(key))
    .flatMap(([key, value]) =>
      object(value)
        ? [[...prefix, key], ...paths(value, [...prefix, key])]
        : [[...prefix, key]],
    );
}
function keyTokens(raw: string): string[] {
  return raw
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase()
    .split(/[_\-.\s]+/)
    .filter(Boolean);
}
export function synthesize(inputs: Payload[], schema: Schema): Op[] {
  const ops = new Map<string, Op>();
  for (const input of inputs)
    for (const [to, field] of Object.entries(schema)) {
      if (!validate(input, { [to]: field }).length) continue;
      const target = targetPath(to);
      const name = target.at(-1)!;
      const tokens = keyTokens(name);
      const candidates = paths(input)
        .filter(
          (path) =>
            !Object.keys(schema).some(
              (k) =>
                k !== to &&
                JSON.stringify(targetPath(k)) === JSON.stringify(path),
            ),
        )
        .map((from) => ({
          from,
          score:
            JSON.stringify(from) === JSON.stringify(target)
              ? 200
              : from.at(-1) === name
                ? 100
                : keyTokens(from.at(-1)!).filter((t) => tokens.includes(t))
                    .length,
        }))
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score);
      const best = candidates[0];
      if (best && best.score === candidates[1]?.score) continue;
      if (!best && field.default === undefined) continue;
      const kind = !best
        ? "default"
        : field.type === "number" || field.type === "boolean"
          ? field.type
          : field.values
            ? "lowercase"
            : "copy";
      const op: Op = { to, from: best?.from ?? [], kind };
      ops.set(JSON.stringify(op), op);
    }
  return [...ops.values()];
}
