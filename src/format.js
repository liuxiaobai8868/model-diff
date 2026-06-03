/**
 * format.js — terminal output renderer
 */

const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const DIM = '\x1b[2m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const RED = '\x1b[31m';
const CYAN = '\x1b[36m';
const GRAY = '\x1b[90m';

function colorize(text, ...codes) {
  if (!process.stdout.isTTY) return text;
  return codes.join('') + text + RESET;
}

function truncate(text, maxLen = 300) {
  if (!text) return '';
  const clean = text.replace(/\n+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen) + colorize('…', GRAY);
}

/**
 * Print the full comparison to stdout (human-readable)
 * @param {object[]} results
 * @param {object} opts
 * @param {boolean} opts.full      show full response text
 * @param {string}  opts.prompt    original prompt (for header)
 */
export function printHuman(results, { full = false, prompt = '' } = {}) {
  const hr = colorize('─'.repeat(72), GRAY);

  console.log('');
  console.log(colorize('  model-diff', BOLD + CYAN) + colorize('  —  comparing LLM outputs', DIM));
  if (prompt) {
    const p = prompt.length > 80 ? prompt.slice(0, 80) + '…' : prompt;
    console.log(colorize(`  prompt: "${p}"`, DIM));
  }
  console.log(hr);

  for (const r of results) {
    const tag = colorize(`[${r.provider}]`, BOLD + CYAN);
    const modelTag = colorize(r.model, DIM);

    if (r.skipped) {
      console.log(`${tag} ${modelTag}  ${colorize('⊘ ' + r.reason, GRAY)}`);
      continue;
    }

    if (r.error) {
      console.log(`${tag} ${modelTag}  ${colorize('✗ ' + r.error, RED)}`);
      continue;
    }

    console.log(`${tag} ${modelTag}`);
    console.log('');
    const display = full ? r.text : truncate(r.text);
    console.log('  ' + display.replace(/\n/g, '\n  '));
    console.log('');
  }

  console.log(hr);
  printTable(results);
  console.log('');
}

function printTable(results) {
  const headers = ['Provider', 'Model', 'Latency', 'Chars', 'Tokens (in+out)', 'Status'];
  const rows = results.map((r) => {
    if (r.skipped) {
      return [r.provider, r.model, '—', '—', '—', colorize('skipped', GRAY)];
    }
    if (r.error) {
      return [r.provider, r.model, `${r.latencyMs}ms`, '—', '—', colorize('error', RED)];
    }
    const chars = String(r.text.length);
    const tok =
      r.tokens.total > 0
        ? `${r.tokens.input}+${r.tokens.output}=${r.tokens.total}`
        : '—';
    return [
      r.provider,
      r.model,
      colorize(`${r.latencyMs}ms`, latencyColor(r.latencyMs)),
      chars,
      tok,
      colorize('ok', GREEN),
    ];
  });

  // column widths (strip ANSI for measurement)
  const allRows = [headers, ...rows];
  const widths = headers.map((_, ci) =>
    Math.max(...allRows.map((row) => stripAnsi(row[ci]).length))
  );

  const fmt = (row) =>
    '  ' +
    row.map((cell, ci) => padRight(cell, widths[ci])).join('  ');

  console.log(colorize(fmt(headers), BOLD));
  console.log(colorize('  ' + widths.map((w) => '─'.repeat(w)).join('  '), GRAY));
  for (const row of rows) {
    console.log(fmt(row));
  }
}

function latencyColor(ms) {
  if (ms < 2000) return GREEN;
  if (ms < 5000) return YELLOW;
  return RED;
}

function stripAnsi(str) {
  return str.replace(/\x1b\[[0-9;]*m/g, '');
}

function padRight(str, len) {
  const visible = stripAnsi(str);
  const pad = len - visible.length;
  return str + ' '.repeat(Math.max(0, pad));
}
