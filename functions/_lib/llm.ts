// Minimal client for any OpenAI-compatible chat API (Gemini, Groq, OpenRouter,
// Cloudflare Workers AI, OpenAI…). Swap providers with three env vars.

import { DEFAULT_LLM_BASE_URL, DEFAULT_LLM_MODEL, type Env } from './env';

export function hasLlm(env: Env): boolean {
  return Boolean(env.LLM_API_KEY);
}

/** Pull a JSON object out of a model reply, tolerating code fences and chatter. */
export function parseJsonLoose(text: string): unknown {
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { /* fall through */ }
    }
    return null;
  }
}

export async function chatJson(
  env: Env,
  system: string,
  user: string,
  opts: { maxTokens?: number; timeoutMs?: number; fetcher?: typeof fetch } = {},
): Promise<unknown> {
  if (!env.LLM_API_KEY) return null;
  const base = (env.LLM_BASE_URL || DEFAULT_LLM_BASE_URL).replace(/\/$/, '');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 20_000);
  try {
    const res = await (opts.fetcher ?? fetch)(`${base}/chat/completions`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.LLM_API_KEY}` },
      body: JSON.stringify({
        model: env.LLM_MODEL || DEFAULT_LLM_MODEL,
        temperature: 0.2,
        max_tokens: opts.maxTokens ?? 1200,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    });
    if (!res.ok) {
      console.warn('llm error', res.status, (await res.text()).slice(0, 300));
      return null;
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = data.choices?.[0]?.message?.content;
    return typeof content === 'string' ? parseJsonLoose(content) : null;
  } catch (err) {
    console.warn('llm failed', String(err));
    return null;
  } finally {
    clearTimeout(timer);
  }
}
