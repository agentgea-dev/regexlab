import OpenAI from "openai";
import { runRegex } from "./engine";

/**
 * llm.ts — OPTIONAL natural-language -> pattern suggestion.
 *
 * Guardrail (the whole point): the LLM ONLY proposes a candidate pattern STRING.
 * It never sees the sample text and never reports matches. The deterministic
 * `runRegex` engine then executes that pattern against the user's text and
 * decides what actually matches. The model is structurally incapable of
 * fabricating a match — worst case it proposes an invalid pattern, which the
 * engine reports honestly as an error.
 *
 * Works with OpenAI cloud or any OpenAI-compatible endpoint (Ollama, vLLM,
 * LiteLLM, 9router) via OPENAI_BASE_URL. With no key the feature is disabled and
 * the UI says so — all matching still works via the engine.
 */

export const CHAT_MODEL = process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini";

export function getChatClient(): OpenAI | null {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  return new OpenAI({ apiKey, baseURL: process.env.OPENAI_BASE_URL || undefined });
}

export function llmEnabled(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}

function buildPrompt(description: string): string {
  return `You are a regex assistant. The user describes, in natural language, what
they want to match. Reply with ONE JavaScript-compatible regular expression that
captures their intent.

RULES:
- Return ONLY a JSON object: {"pattern": "...", "flags": "..."}.
- "pattern" is the regex SOURCE without leading/trailing slashes.
- "flags" is a string of standard flags (e.g. "g", "gi", "gm") — usually "g".
- Do NOT claim what it matches. Do NOT include the sample text. Just the pattern.
- Prefer correctness and simplicity over cleverness.

USER REQUEST: ${JSON.stringify(description)}`;
}

/** Pull a pattern candidate out of possibly-messy model output. */
function extractPattern(raw: string): { pattern: string; flags: string } | null {
  const cleaned = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    const obj = JSON.parse(cleaned) as { pattern?: unknown; flags?: unknown };
    if (typeof obj.pattern === "string" && obj.pattern.length > 0) {
      const flags = typeof obj.flags === "string" ? obj.flags : "g";
      return { pattern: obj.pattern, flags };
    }
  } catch {
    // fall through to a loose extraction
  }
  const m = /"pattern"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(cleaned);
  if (m) {
    let pattern = m[1];
    try {
      pattern = JSON.parse(`"${pattern}"`);
    } catch {
      /* keep raw */
    }
    const fm = /"flags"\s*:\s*"([a-z]*)"/i.exec(cleaned);
    return { pattern, flags: fm ? fm[1] : "g" };
  }
  return null;
}

export interface SuggestResult {
  /** The pattern the LLM proposed (may be null on total failure). */
  pattern: string | null;
  flags: string;
  /** Whether the proposed pattern is a valid regex (checked by the engine). */
  valid: boolean;
  /** Number of matches the ENGINE found against the provided text. */
  matchCount: number;
  /** Honest note about what happened. */
  note: string;
  engine: "ai";
}

/**
 * Ask the LLM for a pattern, then let the deterministic engine execute it.
 * The returned matchCount ALWAYS comes from runRegex, never from the model.
 */
export async function suggestPattern(
  description: string,
  text: string
): Promise<SuggestResult> {
  const client = getChatClient();
  if (!client) {
    throw new Error("LLM not configured");
  }

  const completion = await client.chat.completions.create({
    model: CHAT_MODEL,
    temperature: 0,
    messages: [
      { role: "system", content: "You output strict JSON only: {\"pattern\":\"...\",\"flags\":\"...\"}." },
      { role: "user", content: buildPrompt(description) },
    ],
  });

  const rawOut = completion.choices[0]?.message?.content?.trim() || "";
  const extracted = extractPattern(rawOut);

  if (!extracted) {
    return {
      pattern: null,
      flags: "g",
      valid: false,
      matchCount: 0,
      note: "Model did not return a usable pattern.",
      engine: "ai",
    };
  }

  // The ENGINE decides matches — the model never does.
  const run = runRegex(extracted.pattern, extracted.flags, text);
  if (!run.ok) {
    return {
      pattern: extracted.pattern,
      flags: extracted.flags,
      valid: false,
      matchCount: 0,
      note: `Engine rejected the AI pattern: ${run.error}`,
      engine: "ai",
    };
  }

  return {
    pattern: extracted.pattern,
    flags: extracted.flags,
    valid: true,
    matchCount: run.count,
    note: `AI proposed the pattern; the RegExp engine executed it and found ${run.count} match(es).`,
    engine: "ai",
  };
}
