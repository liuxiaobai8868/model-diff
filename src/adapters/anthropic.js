/**
 * Anthropic Claude adapter
 * Requires env: ANTHROPIC_API_KEY
 */

export const PROVIDER_NAME = 'claude';
export const DEFAULT_MODEL = 'claude-3-5-haiku-20241022';

export function isAvailable() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export async function call({ prompt, model, timeout }) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const resolvedModel = model || DEFAULT_MODEL;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  let response;
  try {
    response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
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
  const content = data?.content?.[0]?.text ?? '';
  const inputTokens = data?.usage?.input_tokens ?? 0;
  const outputTokens = data?.usage?.output_tokens ?? 0;

  return {
    provider: PROVIDER_NAME,
    model: resolvedModel,
    text: content,
    tokens: { input: inputTokens, output: outputTokens, total: inputTokens + outputTokens },
  };
}
