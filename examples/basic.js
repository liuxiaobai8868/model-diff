/**
 * Basic library usage example
 *
 * Prerequisites:
 *   export ANTHROPIC_API_KEY=sk-ant-...
 *   export OPENAI_API_KEY=sk-...
 *   export GEMINI_API_KEY=...
 *
 * Run:
 *   node examples/basic.js
 */

import { run, printHuman } from '../src/index.js';

const prompt = 'Explain recursion in one sentence, as if talking to a 10-year-old.';

console.log('Running comparison...\n');

const results = await run({
  prompt,
  models: ['claude', 'gpt', 'gemini'],
  timeout: 30_000,
});

printHuman(results, { full: true, prompt });
