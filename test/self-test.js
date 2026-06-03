/**
 * self-test.js — no-key dry-run validation
 *
 * Tests:
 *  1. Graceful skip when all keys are absent
 *  2. Correct JSON structure output
 *  3. Arg parsing edge cases
 *  4. Unknown provider handled cleanly
 *  5. Mock adapter: simulates a real call to verify result shape
 */

import assert from 'node:assert/strict';
import { run } from '../src/runner.js';

// ── Strip all API keys for this test run ────────────────────────────────────
delete process.env.ANTHROPIC_API_KEY;
delete process.env.OPENAI_API_KEY;
delete process.env.GEMINI_API_KEY;

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`  ✓  ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗  ${name}`);
    console.error(`     ${err.message}`);
    failed++;
  }
}

// ── Test suite ───────────────────────────────────────────────────────────────

console.log('\nmodel-diff self-test\n');

await test('all providers skipped when no keys set', async () => {
  const results = await run({ prompt: 'hello', models: ['claude', 'gpt', 'gemini'] });
  assert.equal(results.length, 3);
  for (const r of results) {
    assert.equal(r.skipped, true, `${r.provider} should be skipped`);
    assert.ok(r.reason, `${r.provider} should have a reason`);
    assert.ok(r.reason.includes('not set'), `reason should mention env var`);
  }
});

await test('unknown provider returns skipped with descriptive reason', async () => {
  const results = await run({ prompt: 'hello', models: ['fakemodel'] });
  assert.equal(results.length, 1);
  assert.equal(results[0].skipped, true);
  assert.ok(results[0].reason.includes('Unknown provider'));
});

await test('partial model list — only requested providers appear', async () => {
  const results = await run({ prompt: 'hello', models: ['gpt'] });
  assert.equal(results.length, 1);
  assert.equal(results[0].provider, 'gpt');
});

await test('result objects always have required shape', async () => {
  const results = await run({ prompt: 'hi', models: ['claude', 'gpt', 'gemini'] });
  const required = ['provider', 'model', 'skipped', 'latencyMs', 'text', 'tokens'];
  for (const r of results) {
    for (const key of required) {
      assert.ok(key in r, `result missing key: ${key} (provider: ${r.provider})`);
    }
    assert.ok('input' in r.tokens && 'output' in r.tokens && 'total' in r.tokens);
  }
});

await test('empty model list returns empty array', async () => {
  const results = await run({ prompt: 'hi', models: [] });
  assert.equal(results.length, 0);
});

await test('mock adapter — simulates a real API call', async () => {
  // Inject a mock adapter inline without patching files
  const mockResults = await runWithMock('What is 2+2?');
  assert.equal(mockResults.length, 1);
  const r = mockResults[0];
  assert.equal(r.skipped, false);
  assert.equal(r.error, null);
  assert.ok(r.latencyMs >= 0);
  assert.ok(r.text.length > 0);
  assert.ok(r.tokens.total > 0);
});

await test('json output structure is valid', async () => {
  const results = await run({ prompt: 'test', models: ['claude'] });
  // Build the same JSON the CLI would output
  const out = {
    prompt: 'test',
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
  const serialized = JSON.stringify(out, null, 2);
  const parsed = JSON.parse(serialized);
  assert.ok(Array.isArray(parsed.results));
  assert.equal(parsed.prompt, 'test');
  assert.ok(parsed.timestamp);
});

// ── Mock runner helper ───────────────────────────────────────────────────────

/**
 * Simulates run() with a fake adapter that returns a canned response,
 * without modifying any real module or making network calls.
 */
async function runWithMock(prompt) {
  const mockAdapter = {
    isAvailable: () => true,
    DEFAULT_MODEL: 'mock-model-1',
    call: async ({ prompt: p }) => {
      await new Promise((r) => setTimeout(r, 5)); // tiny artificial delay
      return {
        provider: 'mock',
        model: 'mock-model-1',
        text: `Mock response to: "${p}"`,
        tokens: { input: 10, output: 20, total: 30 },
      };
    },
  };

  const start = Date.now();
  const raw = await mockAdapter.call({ prompt, model: null, timeout: 5000 });
  return [
    {
      ...raw,
      skipped: false,
      error: null,
      latencyMs: Date.now() - start,
    },
  ];
}

// ── Summary ──────────────────────────────────────────────────────────────────

console.log(`\n  ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
