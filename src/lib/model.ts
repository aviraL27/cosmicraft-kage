import type { PipelineSnapshot } from "./store";
import { diagnose } from "./store";
import { checkPatch } from "./transform";
export function llmConfigured() {
  return Boolean(process.env.GROQ_API_KEY || process.env.OPENAI_API_KEY);
}

export async function refine(p: PipelineSnapshot) {
  const incident = p.incident;
  const useGroq = Boolean(process.env.GROQ_API_KEY);
  const apiKey = useGroq
    ? process.env.GROQ_API_KEY
    : process.env.OPENAI_API_KEY;
  if (!apiKey || !incident) return;
  const endpoint =
    process.env.LLM_BASE_URL ||
    (useGroq
      ? "https://api.groq.com/openai/v1/chat/completions"
      : "https://api.openai.com/v1/chat/completions");
  const model =
    process.env.LLM_MODEL ||
    (useGroq
      ? process.env.GROQ_MODEL || "llama-3.3-70b-versatile"
      : process.env.OPENAI_MODEL || "gpt-4o-mini");
  const revision = incident.revision;
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      signal: AbortSignal.timeout(4500),
      headers: {
        Authorization: "Bearer " + apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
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
    diagnose(p, patch, useGroq ? "Groq proposal" : "Model proposal");
    if (incident.proof.some((r) => r.errors.length)) diagnose(p, fallback);
  } catch {
    /* The locally verified candidate remains available offline. */
  }
}
