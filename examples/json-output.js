/**
 * JSON output example — pipe results into jq or save to file
 *
 * Run:
 *   node examples/json-output.js
 *   node examples/json-output.js | jq '.results[].latencyMs'
 */

import { run } from '../src/index.js';

const prompt = 'Write a one-line Python function that reverses a string.';

const results = await run({
  prompt,
  models: ['claude', 'gpt', 'gemini'],
  timeout: 30_000,
});

const out = {
  prompt,
  timestamp: new Date().toISOString(),
  results: results.map((r) => ({
    provider: r.provider,
    model: r.model,
    skipped: r.skipped ?? false,
    reason: r.reason ?? null,
    error: r.error ?? null,
    latencyMs: r.latencyMs,
    text: r.text,
    chars: r.text ? r.text.length : 0,
    tokens: r.tokens,
  })),
};

process.stdout.write(JSON.stringify(out, null, 2) + '\n');
