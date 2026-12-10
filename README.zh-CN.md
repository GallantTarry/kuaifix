# fix-md-url

[English](./README.md) | 简体中文

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js >= 18](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/types-included-3178c6.svg)](./index.d.ts)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-success.svg)](./package.json)

一个轻量、零依赖且自带 TypeScript 类型声明（`.d.ts`）的 Node.js 命令行工具与库，用于将 Markdown 文件中冗余的自引用链接 `[https://example.com](https://example.com)` 批量还原为纯网址 `https://example.com`。

## 为什么需要它？

从网页、富文本编辑器或 AI 对话框复制 Markdown 到 IDE（如 WebStorm、Obsidian）时，代码块或正文里的普通链接经常会被自动套壳成错误的 Markdown 超链接，导致代码示例直接报错：

**修复前：**
```javascript
const res = await fetch('[https://api.example.com/users](https://api.example.com/users)');
```

**修复后：**
```javascript
const res = await fetch('https://api.example.com/users');
```

## 核心特性

- **零第三方依赖**：完全基于 Node.js 原生模块（`node:fs`、`node:path`），安装即用。
- **内置 TypeScript 类型**：自带 `index.d.ts` 声明文件，提供完整代码提示与类型检查。
- **默认安全，不误伤正常语法**：
    - 保留正常带标题的链接，如 `[官方文档](https://example.com)`。
    - 保留显示文本与地址不一致的链接，如 `[https://a.com](https://b.com)`。
    - 保留 Markdown 图片语法，如 `![https://example.com/logo.png](https://example.com/logo.png)`。
- **递归扫描与自动忽略**：自动遍历子目录，并默认跳过 `.git`、`node_modules`、`dist`、`build`、`.idea`、`.vscode` 等目录。
- **仅修复代码模式**：提供 `--code-only` 参数，仅清理围栏代码块（`` ``` `` / `~~~`）和行内代码（`` `...` ``）中的错误链接，保持正文不动。
- **支持 CI 校验**：提供 `--check` 模式，只检测不改写文件，发现问题时返回退出码 `1`。

## 安装方式

### 使用 `npx` 直接运行
```bash
npx fix-md-url
```

### 全局安装
```bash
npm install -g fix-md-url
```

### 本地克隆并全局注册
```bash
git clone https://github.com/GallantTarry/fix-md-url.git
cd fix-md-url
npm link
```

## 使用方法

```bash
# 递归扫描并修复当前目录及子目录下所有 Markdown 文件
fix-md-url

# 仅修复指定文件或目录
fix-md-url README.md docs/

# 仅修复代码块和行内代码中的错误链接
fix-md-url --code-only

# 仅预览将被修复的文件与数量，不实际写入磁盘
fix-md-url --dry-run

# CI 检测模式（发现未修复链接时返回退出码 1）
fix-md-url --check
```

### 命令行参数一览

| 参数 | 说明 | 默认值 |
| --- | --- | --- |
| `--check` | 仅检测不修改文件；若发现问题则返回退出码 `1` | `false` |
| `--dry-run` | 预览将会修改的文件列表与替换数量，不写入磁盘 | `false` |
| `--code-only` | 仅修复围栏代码块与行内代码中的链接 | `false` |
| `--ext <list>` | 指定扫描的文件后缀，英文逗号分隔 | `.md,.mdx,.markdown` |
| `--ignore <list>` | 额外忽略的目录名，英文逗号分隔 | — |
| `-q, --quiet` | 静默模式，隐藏逐文件输出日志 | `false` |
| `-v, --version` | 查看当前版本号 | — |
| `-h, --help` | 查看帮助说明 | — |

## 代码调用（API）

```typescript
import { fixMarkdownText, fixFile, fixTargets } from 'fix-md-url';

// 1. 直接处理 Markdown 字符串
const { content, count } = fixMarkdownText(
  "fetch('[https://api.example.com](https://api.example.com)')",
  { codeOnly: false }
);

// 2. 修复单个文件
fixFile('./README.md', { dryRun: false });

// 3. 递归修复多个文件或目录
const report = fixTargets(['./docs', './README.md'], { codeOnly: true });
console.log(report);
```

## 本地测试

```bash
npm test
```

## 开源协议

[MIT](./LICENSE) © 2026 GallantTarry