import type { PipelineSnapshot } from "./store";
import { diagnose } from "./store";
import { checkPatch } from "./transform";
export async function refine(p: PipelineSnapshot) {
  const incident = p.incident;
  if (!process.env.OPENAI_API_KEY || !incident) return;
  const revision = incident.revision;
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: AbortSignal.timeout(4500),
      headers: {
        Authorization: "Bearer " + process.env.OPENAI_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              'Return JSON {"patch":[{"from":["path"],"to":"canonical_key","kind":"copy|number|boolean|lowercase|default"}]}. Review candidate operations for this schema. Preserve source meaning.',
          },
          {
            role: "user",
            content: JSON.stringify({
              schema: p.schema,
              candidate: incident.patch,
              errors: incident.proof.flatMap((r) => r.errors),
            }),
          },
        ],
      }),
    });
    if (!response.ok) return;
    const data = await response.json();
    const patch = JSON.parse(data.choices[0].message.content).patch;
    if (
      p.incident !== incident ||
      incident.revision !== revision ||
      !checkPatch(patch, p.schema)
    )
      return;
    const fallback = incident.patch;
    diagnose(p, patch, "Model proposal");
    if (incident.proof.some((r) => r.errors.length)) diagnose(p, fallback);
  } catch {
    /* The locally verified candidate remains available offline. */
  }
}
