/**
 * OpenAI adapter
 * Requires env: OPENAI_API_KEY
 */

export const PROVIDER_NAME = 'gpt';
export const DEFAULT_MODEL = 'gpt-4o-mini';

export function isAvailable() {
  return Boolean(process.env.OPENAI_API_KEY);
}

export async function call({ prompt, model, timeout }) {
  const apiKey = process.env.OPENAI_API_KEY;
  const resolvedModel = model || DEFAULT_MODEL;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  let response;
  try {
    response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: resolvedModel,
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`HTTP ${response.status}: ${text.slice(0, 200)}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content ?? '';
  const usage = data?.usage ?? {};

  return {
    provider: PROVIDER_NAME,
    model: resolvedModel,
    text: content,
    tokens: {
      input: usage.prompt_tokens ?? 0,
      output: usage.completion_tokens ?? 0,
      total: usage.total_tokens ?? 0,
    },
  };
}
