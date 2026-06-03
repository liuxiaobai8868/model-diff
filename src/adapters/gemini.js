/**
 * Google Gemini adapter
 * Requires env: GEMINI_API_KEY
 */

export const PROVIDER_NAME = 'gemini';
export const DEFAULT_MODEL = 'gemini-1.5-flash';

export function isAvailable() {
  return Boolean(process.env.GEMINI_API_KEY);
}

export async function call({ prompt, model, timeout }) {
  const apiKey = process.env.GEMINI_API_KEY;
  const resolvedModel = model || DEFAULT_MODEL;

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${resolvedModel}:generateContent` +
    `?key=${apiKey}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 1024 },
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
  const content = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  const usage = data?.usageMetadata ?? {};

  return {
    provider: PROVIDER_NAME,
    model: resolvedModel,
    text: content,
    tokens: {
      input: usage.promptTokenCount ?? 0,
      output: usage.candidatesTokenCount ?? 0,
      total: usage.totalTokenCount ?? 0,
    },
  };
}
