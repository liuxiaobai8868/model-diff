# model-diff

Send one prompt to multiple LLMs simultaneously and compare their outputs side-by-side — with latency, length, and token stats.

```
  model-diff  —  comparing LLM outputs
  prompt: "Explain recursion in one sentence"
────────────────────────────────────────────────────────────────────────
[claude] claude-3-5-haiku-20241022

  Recursion is when a function calls itself with a simpler version of the
  same problem until it reaches a base case that can be solved directly.

[gpt] gpt-4o-mini

  Recursion is a programming technique where a function solves a problem
  by calling itself with a smaller input until a base condition is met.

[gemini] gemini-1.5-flash

  Recursion is when a function calls itself repeatedly, each time with a
  slightly simpler problem, until it reaches a trivial base case.

────────────────────────────────────────────────────────────────────────
Provider  Model                        Latency  Chars  Tokens (in+out)  Status
────────  ──────────────────────────── ───────  ─────  ───────────────  ──────
claude    claude-3-5-haiku-20241022    843ms    142    12+38=50         ok
gpt       gpt-4o-mini                  1204ms   148    14+42=56         ok
gemini    gemini-1.5-flash             672ms    133    11+35=46         ok
```

## Features

- Concurrent requests — all providers called in parallel, true latency measurement
- Graceful skip — providers without a configured API key are skipped with a clear message, never crash
- Stats table — latency (ms), output length (chars), token counts (input + output + total)
- `--full` — show complete responses; default shows a 300-char preview
- `--json` — structured JSON output for scripting / logging
- Per-provider model override flags
- `--file` — read long prompts from a text file
- Per-request timeout with clean error reporting
- Zero npm dependencies — pure Node.js 18+ built-ins

## Requirements

- Node.js 18 or later (uses native `fetch`)
- API keys for the providers you want to use

## Installation

```bash
# From npm (once published)
npm install -g model-diff

# Or run directly from source
git clone https://github.com/liuxiaobai8868/model-diff
cd model-diff
node src/cli.js "your prompt"
```

## API Keys

Set environment variables for the providers you want to use. Any provider without a key is silently skipped.

```bash
export ANTHROPIC_API_KEY=sk-ant-...
export OPENAI_API_KEY=sk-...
export GEMINI_API_KEY=AIza...
```

## Usage

```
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
```

### Examples

```bash
# Compare all three providers
model-diff "What is the meaning of life?"

# Only Claude and Gemini, show full responses
model-diff "Write a haiku about debugging" --models claude,gemini --full

# Use specific models
model-diff "Summarize this" --claude-model claude-opus-4-5 --gpt-model gpt-4o

# Read prompt from file
model-diff --file examples/prompt.txt

# JSON output (pipe to jq)
model-diff "Hello world" --json | jq '.results[].latencyMs'

# Save results to file
model-diff "Compare sorting algorithms" --json > results.json

# Quick benchmark — just GPT with short timeout
model-diff "ping" --models gpt --timeout 10000
```

### Missing key example

```
[claude] claude-3-5-haiku-20241022  ⊘ ANTHROPIC_API_KEY not set — skipping
[gpt]    gpt-4o-mini                 ok  (1204ms, 148 chars)
[gemini] gemini-1.5-flash            ⊘ GEMINI_API_KEY not set — skipping
```

### JSON output structure

```json
{
  "prompt": "your prompt",
  "timestamp": "2026-06-03T10:00:00.000Z",
  "results": [
    {
      "provider": "claude",
      "model": "claude-3-5-haiku-20241022",
      "skipped": false,
      "reason": null,
      "error": null,
      "latencyMs": 843,
      "text": "full response text...",
      "chars": 142,
      "tokens": { "input": 12, "output": 38, "total": 50 }
    }
  ]
}
```

## Supported Providers

| Flag        | Provider    | Default model               | Env var             |
|-------------|-------------|-----------------------------|---------------------|
| `claude`    | Anthropic   | claude-3-5-haiku-20241022   | ANTHROPIC_API_KEY   |
| `gpt`       | OpenAI      | gpt-4o-mini                 | OPENAI_API_KEY      |
| `gemini`    | Google      | gemini-1.5-flash            | GEMINI_API_KEY      |

## Library API

```js
import { run, printHuman } from 'model-diff';

const results = await run({
  prompt: 'Your prompt here',
  models: ['claude', 'gpt', 'gemini'],
  modelOverrides: { claude: 'claude-opus-4-5' },
  timeout: 30_000,
});

printHuman(results, { full: true, prompt: 'Your prompt here' });
```

Each result object:

```ts
{
  provider: string        // 'claude' | 'gpt' | 'gemini'
  model: string           // actual model name used
  skipped: boolean        // true if key not set or unknown provider
  reason?: string         // skip reason
  error?: string | null   // API error message if call failed
  latencyMs: number       // wall-clock ms from call start to response
  text: string            // response text
  tokens: {
    input: number
    output: number
    total: number
  }
}
```

## License

MIT — Copyright (c) 2026 liuxiaobai

---

# model-diff（中文说明）

将同一个 prompt 并发发送给多个 LLM 提供商，并排对比输出，附带延迟、字符数、token 统计。

## 快速开始

```bash
# 设置 API key（没有的直接跳过，不会报错）
export ANTHROPIC_API_KEY=sk-ant-...
export OPENAI_API_KEY=sk-...
export GEMINI_API_KEY=AIza...

# 运行
node src/cli.js "用一句话解释递归"

# 仅对比 Claude 和 GPT，显示完整回答
node src/cli.js "给我写一首七言绝句" --models claude,gpt --full

# JSON 输出
node src/cli.js "你好" --json

# 从文件读取 prompt
node src/cli.js --file examples/prompt.txt
```

## 支持的提供商

| 标识     | 提供商  | 默认模型                    | 环境变量            |
|----------|---------|----------------------------|---------------------|
| `claude` | Anthropic | claude-3-5-haiku-20241022 | ANTHROPIC_API_KEY   |
| `gpt`    | OpenAI  | gpt-4o-mini                | OPENAI_API_KEY      |
| `gemini` | Google  | gemini-1.5-flash           | GEMINI_API_KEY      |

没有配置 key 的提供商会被优雅跳过，不会导致程序崩溃。

## 选项

```
--models <list>        逗号分隔，如 claude,gpt,gemini（默认：全部三家）
--full                 显示完整回复（默认：300字截断预览）
--json                 输出结构化 JSON
--timeout <ms>         每个请求超时时间，毫秒（默认：30000）
--claude-model <name>  覆盖 Claude 模型
--gpt-model    <name>  覆盖 GPT 模型
--gemini-model <name>  覆盖 Gemini 模型
--file <path>          从文件读取 prompt
-h, --help             查看帮助
```

## 设计原则

- 零 npm 依赖，纯 Node.js 18+ 内置模块
- 并发请求，真实延迟测量
- 任何一家 API 报错只标记该家失败，不影响其他
- 所有请求有超时保护
