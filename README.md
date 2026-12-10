# kuaifix (`kf`)

English | [简体中文](./README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js >= 18](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/types-included-3178c6.svg)](./index.d.ts)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-success.svg)](./package.json)

A lightweight, zero-dependency clipboard auto-fixer, CLI tool, and Node.js library (with built-in TypeScript declarations) that unwraps redundant self-linked URLs like `[https://example.com](https://example.com)` back into plain URLs in Markdown.

## Why?

When copying Markdown from web pages, rich-text editors, or AI chats into IDEs (such as WebStorm or Obsidian), plain URLs inside code blocks or prose often get auto-wrapped into broken Markdown links:

**Before:**
```javascript
const res = await fetch('[https://api.example.com/users](https://api.example.com/users)');
```

**After:**
```javascript
const res = await fetch('https://api.example.com/users');
```

With **`kuaifix`**, just run `kf` in the background—every time you copy broken Markdown, it cleans your clipboard automatically so `Ctrl+V` pastes clean URLs right away. You can also batch-fix existing local Markdown files or run CI checks.

## Features

- **Live clipboard auto-fix**: Run `kf` to watch your clipboard and clean redundant URLs automatically on copy.
- **Short & snappy CLI**: Provides both `kf` and `kuaifix` commands (`kf`, `kf c`, `kf .`, `kf -C`).
- **Zero dependencies**: Built purely on native Node.js modules (`node:fs`, `node:path`, `node:child_process`) and native OS clipboard utilities.
- **Low-overhead & non-intrusive**:
  - On Windows, uses a single persistent PowerShell process with Win32 `GetClipboardSequenceNumber()` to stay near-zero CPU when idle.
  - Leaves images, files, and normal text untouched—only writes back when redundant self-linked URLs are detected.
- **TypeScript ready**: Ships with bundled `index.d.ts` type definitions.
- **Safe by default**:
  - Preserves titled links like `[Official Docs](https://example.com)`.
  - Preserves mismatched links like `[https://a.com](https://b.com)`.
  - Preserves Markdown images like `![https://example.com/logo.png](https://example.com/logo.png)`.
- **Code-only mode**: Optional `-C` / `--code-only` flag to only clean URLs inside fenced code blocks and inline code spans.
- **Recursive file scanning & CI checks**: Automatically skips `.git`, `node_modules`, `dist`, `build`, `.idea`, `.vscode`, etc., and supports `--check` (exits with code `1` if issues exist).

## Installation

### Run directly with `npx`
```bash
npx kuaifix
```

### Global installation
```bash
npm install -g kuaifix
```

### Local link from source
```bash
git clone https://github.com/GallantTarry/kuaifix.git
cd kuaifix
npm link
```

> **Platform notes:** Windows (PowerShell) and macOS (`pbpaste`/`pbcopy`) work out of the box. Linux uses `wl-paste`/`wl-copy` on Wayland, or `xclip` / `xsel` on X11.

## Usage

```bash
# 1. Watch clipboard continuously and auto-fix on copy (default)
kf

# 2. Watch clipboard, fixing only URLs inside code blocks & inline code
kf -C

# 3. Fix current clipboard content once and exit
kf c

# 4. Recursively fix all Markdown files in the current directory
kf .

# 5. Fix specific files or directories
kf README.md docs/

# 6. Preview changes without writing to disk
kf . --dry

# 7. CI check mode (returns exit code 1 if any redundant URL is found)
kf . --check
```

### Subcommands

| Subcommand | Alias | Description |
| --- | --- | --- |
| *(none)* | `w`, `watch` | Start live clipboard auto-fixer (default when no paths are passed) |
| `c` | `clip` | Fix current clipboard content once and exit |
| `f` | `fix` | Explicitly run file-fixing mode on the current directory or given paths |

### CLI Options

| Option | Description | Default |
| --- | --- | --- |
| `-w, --watch` | Watch clipboard continuously | `true` *(when no target)* |
| `-c, --clip` | Fix current clipboard once and exit | `false` |
| `-C, --code, --code-only` | Only fix URLs inside fenced code blocks and inline code spans | `false` |
| `--interval <ms>` | Clipboard check interval in milliseconds (minimum `50`) | `250` |
| `--check` | Check files without modifying them; exits with `1` if issues exist | `false` |
| `--dry, --dry-run` | Preview changes without writing to disk or clipboard | `false` |
| `--ext <list>` | Comma-separated list of file extensions to scan | `.md,.mdx,.markdown` |
| `--ignore <list>` | Comma-separated extra directory names to ignore | — |
| `-q, --quiet` | Suppress normal log output | `false` |
| `-v, --version` | Print version number | — |
| `-h, --help` | Show help message | — |

## Programmatic API

```typescript
import {
  fixMarkdownText,
  fixFile,
  fixTargets,
  fixClipboard,
  watchClipboard,
} from 'kuaifix';

// 1. Transform raw Markdown text
const { content, count } = fixMarkdownText(
  "fetch('[https://api.example.com](https://api.example.com)')",
  { codeOnly: false }
);

// 2. Fix a single file
fixFile('./README.md', { dryRun: false });

// 3. Recursively fix files or folders
const report = fixTargets(['./docs', './README.md'], { codeOnly: true });
console.log(report);

// 4. Fix current clipboard once
const clipResult = fixClipboard({ codeOnly: false });
console.log(clipResult);

// 5. Watch clipboard continuously
const stop = watchClipboard({
  codeOnly: false,
  interval: 250,
  onReady: () => console.log('Watching clipboard...'),
  onFix: ({ count }) => console.log(`Fixed ${count} URL(s)`),
  onError: (err) => console.error(err),
});

// Call stop() when you want to stop watching
```

## Development & Testing

```bash
npm test
```

## License

[MIT](./LICENSE) © 2026 GallantTarry
