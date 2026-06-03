#!/usr/bin/env node
/**
 * model-diff CLI entry point
 *
 * Usage:
 *   model-diff "your prompt" [options]
 *   model-diff --file prompt.txt [options]
 */

import { readFileSync } from 'node:fs';
import { run } from './runner.js';
import { printHuman } from './format.js';

// ── Arg parsing (zero deps) ─────────────────────────────────────────────────

function parseArgs(argv) {
  const args = argv.slice(2);
  const opts = {
    prompt: null,
    file: null,
    models: ['claude', 'gpt', 'gemini'],
    full: false,
    json: false,
    timeout: 30_000,
    claudeModel: null,
    gptModel: null,
    geminiModel: null,
    help: false,
  };

  let i = 0;
  while (i < args.length) {
    const a = args[i];
    switch (a) {
      case '-h':
      case '--help':
        opts.help = true;
        break;
      case '--file':
        opts.file = args[++i];
        break;
      case '--models':
        opts.models = args[++i].split(',').map((s) => s.trim().toLowerCase());
        break;
      case '--full':
        opts.full = true;
        break;
      case '--json':
        opts.json = true;
        break;
      case '--timeout':
        opts.timeout = Number(args[++i]);
        break;
      case '--claude-model':
        opts.claudeModel = args[++i];
        break;
      case '--gpt-model':
        opts.gptModel = args[++i];
        break;
      case '--gemini-model':
        opts.geminiModel = args[++i];
        break;
      default:
        if (!a.startsWith('-')) {
          opts.prompt = a;
        } else {
          console.error(`Unknown flag: ${a}`);
          process.exit(1);
        }
    }
    i++;
  }

  return opts;
}

function printHelp() {
  console.log(`
model-diff — compare LLM outputs side-by-side

USAGE
  model-diff "your prompt" [options]
  model-diff --file prompt.txt [options]

OPTIONS
  --models <list>        Comma-separated providers: claude,gpt,gemini  (default: all three)
  --full                 Show full response text (default: truncated preview)
  --json                 Output structured JSON instead of human-readable table
  --timeout <ms>         Per-request timeout in ms (default: 30000)
  --claude-model <name>  Override Anthropic model  (default: claude-3-5-haiku-20241022)
  --gpt-model    <name>  Override OpenAI model     (default: gpt-4o-mini)
  --gemini-model <name>  Override Gemini model     (default: gemini-1.5-flash)
  --file <path>          Read prompt from a text file
  -h, --help             Show this help

ENVIRONMENT VARIABLES
  ANTHROPIC_API_KEY      Required for claude
  OPENAI_API_KEY         Required for gpt
  GEMINI_API_KEY         Required for gemini
  (providers without a key are gracefully skipped)

EXAMPLES
  model-diff "Explain quantum entanglement in one sentence"
  model-diff "Write a haiku" --models claude,gemini --full
  model-diff --file my-prompt.txt --json
  model-diff "Hello" --models gpt --gpt-model gpt-4o
`);
}

// ── Main ────────────────────────────────────────────────────────────────────

async function main() {
  const opts = parseArgs(process.argv);

  if (opts.help) {
    printHelp();
    process.exit(0);
  }

  // Resolve prompt
  let prompt = opts.prompt;
  if (opts.file) {
    try {
      prompt = readFileSync(opts.file, 'utf8').trim();
    } catch (err) {
      console.error(`Cannot read file "${opts.file}": ${err.message}`);
      process.exit(1);
    }
  }

  if (!prompt) {
    console.error('Error: provide a prompt as an argument or via --file <path>');
    console.error('       Run with --help for usage.');
    process.exit(1);
  }

  if (isNaN(opts.timeout) || opts.timeout <= 0) {
    console.error('Error: --timeout must be a positive number of milliseconds');
    process.exit(1);
  }

  const modelOverrides = {};
  if (opts.claudeModel) modelOverrides.claude = opts.claudeModel;
  if (opts.gptModel) modelOverrides.gpt = opts.gptModel;
  if (opts.geminiModel) modelOverrides.gemini = opts.geminiModel;

  const results = await run({
    prompt,
    models: opts.models,
    modelOverrides,
    timeout: opts.timeout,
  });

  if (opts.json) {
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
    console.log(JSON.stringify(out, null, 2));
  } else {
    printHuman(results, { full: opts.full, prompt });
  }
}

main().catch((err) => {
  console.error('Fatal:', err.message);
  process.exit(1);
});
