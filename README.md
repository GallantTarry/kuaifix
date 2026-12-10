# fix-md-url

English | [简体中文](./README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js >= 18](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/types-included-3178c6.svg)](./index.d.ts)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-success.svg)](./package.json)

A lightweight, zero-dependency CLI tool and Node.js library (with built-in TypeScript declarations) that unwraps redundant self-linked URLs like `[https://example.com](https://example.com)` back into plain URLs in Markdown files.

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

## Features

- **Zero dependencies**: Built purely on native Node.js modules (`node:fs`, `node:path`).
- **TypeScript ready**: Ships with bundled `.d.ts` type definitions.
- **Safe by default**:
    - Preserves titled links like `[Official Docs](https://example.com)`.
    - Preserves mismatched links like `[https://a.com](https://b.com)`.
    - Preserves Markdown images like `![https://example.com/logo.png](https://example.com/logo.png)`.
- **Recursive scanning**: Automatically skips `.git`, `node_modules`, `dist`, `build`, `.idea`, `.vscode`, etc.
- **Code-only mode**: Optional `--code-only` flag to only clean URLs inside fenced code blocks and inline code spans.
- **CI friendly**: Use `--check` to verify repositories without modifying files (exits with code `1` if issues are detected).

## Installation

### Run directly with `npx`
```bash
npx fix-md-url
```

### Global installation
```bash
npm install -g fix-md-url
```

### Local link from source
```bash
git clone https://github.com/GallantTarry/fix-md-url.git
cd fix-md-url
npm link
```

## Usage

```bash
# Scan and fix all Markdown files in the current directory recursively
fix-md-url

# Fix specific files or directories
fix-md-url README.md docs/

# Only fix URLs inside code blocks and inline code
fix-md-url --code-only

# Preview changes without modifying any files
fix-md-url --dry-run

# CI check mode (returns exit code 1 if any redundant URL is found)
fix-md-url --check
```

### CLI Options

| Option | Description | Default |
| --- | --- | --- |
| `--check` | Check files without modifying them; exits with `1` if issues exist | `false` |
| `--dry-run` | Preview files that would be modified without writing to disk | `false` |
| `--code-only` | Only fix URLs inside fenced code blocks and inline code spans | `false` |
| `--ext <list>` | Comma-separated list of file extensions to scan | `.md,.mdx,.markdown` |
| `--ignore <list>` | Comma-separated extra directory names to ignore | — |
| `-q, --quiet` | Suppress per-file output | `false` |
| `-v, --version` | Print version number | — |
| `-h, --help` | Show help message | — |

## Programmatic API

```typescript
import { fixMarkdownText, fixFile, fixTargets } from 'fix-md-url';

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
```

## Development & Testing

```bash
npm test
```

## License

[MIT](./LICENSE) © 2026 GallantTarry