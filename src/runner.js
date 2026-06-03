/**
 * runner.js — concurrent dispatch to all requested adapters
 */

import * as anthropic from './adapters/anthropic.js';
import * as openai from './adapters/openai.js';
import * as gemini from './adapters/gemini.js';

const ADAPTER_MAP = {
  claude: anthropic,
  gpt: openai,
  gemini: gemini,
};

/**
 * @param {object} opts
 * @param {string}   opts.prompt
 * @param {string[]} opts.models       e.g. ['claude','gpt','gemini']
 * @param {object}   opts.modelOverrides  { claude: 'claude-3-opus-...', gpt: '...', gemini: '...' }
 * @param {number}   opts.timeout      ms per request
 * @returns {Promise<Result[]>}
 */
export async function run({ prompt, models, modelOverrides = {}, timeout = 30_000 }) {
  const tasks = models.map((name) => {
    const adapter = ADAPTER_MAP[name];

    if (!adapter) {
      return Promise.resolve({
        provider: name,
        model: name,
        skipped: true,
        reason: `Unknown provider "${name}". Valid: ${Object.keys(ADAPTER_MAP).join(', ')}`,
        latencyMs: 0,
        text: '',
        tokens: { input: 0, output: 0, total: 0 },
      });
    }

    if (!adapter.isAvailable()) {
      const envVar = {
        claude: 'ANTHROPIC_API_KEY',
        gpt: 'OPENAI_API_KEY',
        gemini: 'GEMINI_API_KEY',
      }[name];
      return Promise.resolve({
        provider: name,
        model: adapter.DEFAULT_MODEL,
        skipped: true,
        reason: `${envVar} not set — skipping`,
        latencyMs: 0,
        text: '',
        tokens: { input: 0, output: 0, total: 0 },
      });
    }

    const start = Date.now();
    return adapter
      .call({
        prompt,
        model: modelOverrides[name] || null,
        timeout,
      })
      .then((result) => ({
        ...result,
        skipped: false,
        latencyMs: Date.now() - start,
        error: null,
      }))
      .catch((err) => ({
        provider: name,
        model: modelOverrides[name] || adapter.DEFAULT_MODEL,
        skipped: false,
        error: err.name === 'AbortError' ? `Timeout after ${timeout}ms` : err.message,
        latencyMs: Date.now() - start,
        text: '',
        tokens: { input: 0, output: 0, total: 0 },
      }));
  });

  return Promise.all(tasks);
}

export { ADAPTER_MAP };
