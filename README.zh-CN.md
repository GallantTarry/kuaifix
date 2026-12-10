# kuaifix (`kf`)

[English](./README.md) | 简体中文

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js >= 18](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/types-included-3178c6.svg)](./index.d.ts)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-success.svg)](./package.json)

一个轻量、零依赖且自带 TypeScript 类型声明（`.d.ts`）的剪贴板自动修复工具、命令行工具与 Node.js 库，用于将 Markdown 中冗余的自引用链接 `[https://example.com](https://example.com)` 自动还原为纯网址 `https://example.com`。

## 为什么需要它？

从网页、富文本编辑器或 AI 对话框复制 Markdown 到 IDE（如 WebStorm、Obsidian）时，代码块或正文里的普通网址经常会被自动套壳成错误的 Markdown 超链接，导致代码示例直接报错：

**修复前：**
```javascript
const res = await fetch('[https://api.example.com/users](https://api.example.com/users)');
```

**修复后：**
```javascript
const res = await fetch('https://api.example.com/users');
```

使用 **`kuaifix`**，只需要在终端里开一个 `kf`：你照常复制，它会自动把剪贴板里的错误链接洗干净，按下 `Ctrl+V` 贴出来的直接就是干净代码；同时也支持递归批量修复本地 Markdown 文件和 CI 校验。

## 核心特性

- **剪贴板实时自动修复**：直接运行 `kf` 即可常驻监听剪贴板，复制后秒级净化，粘贴即干净。
- **极简短命令**：同时注册 `kf` 和 `kuaifix` 命令（`kf`、`kf c`、`kf .`、`kf -C`），顺手好敲。
- **零第三方依赖**：完全基于 Node.js 原生模块（`node:fs`、`node:path`、`node:child_process`）与系统原生剪贴板能力，安装即用。
- **低占用且不误伤**：
  - Windows 端使用单个常驻 PowerShell 进程配合 Win32 `GetClipboardSequenceNumber()` 检测序列号，待机 CPU 占用极低。
  - 仅在检测到冗余自引用链接时才写回剪贴板，复制图片、文件或普通文本时完全不打扰。
- **内置 TypeScript 类型**：自带 `index.d.ts` 声明文件，提供完整代码提示与类型检查。
- **默认安全，不误伤正常语法**：
  - 保留正常带标题的链接，如 `[官方文档](https://example.com)`。
  - 保留显示文本与地址不一致的链接，如 `[https://a.com](https://b.com)`。
  - 保留 Markdown 图片语法，如 `![https://example.com/logo.png](https://example.com/logo.png)`。
- **仅修复代码模式**：提供 `-C` / `--code-only` 参数，仅清理围栏代码块（`` ``` `` / `~~~`）和行内代码（`` `...` ``）中的错误链接，保持正文不动。
- **递归扫描与 CI 校验**：自动遍历子目录并跳过 `.git`、`node_modules`、`dist`、`build`、`.idea`、`.vscode` 等目录；支持 `--check` 模式，发现问题返回退出码 `1`。

## 安装方式

### 使用 `npx` 直接运行
```bash
npx kuaifix
```

### 全局安装
```bash
npm install -g kuaifix
```

### 本地克隆并全局注册
```bash
git clone https://github.com/GallantTarry/kuaifix.git
cd kuaifix
npm link
```

> **平台说明：** Windows（PowerShell）与 macOS（`pbpaste`/`pbcopy`）开箱即用；Linux 在 Wayland 下使用 `wl-paste`/`wl-copy`，X11 下自动使用 `xclip` 或 `xsel`。

## 使用方法

```bash
# 1. 开启剪贴板实时监听，复制后自动修复（默认模式）
kf

# 2. 开启剪贴板监听，但仅修复代码块和行内代码中的错误链接
kf -C

# 3. 立刻单次修复当前剪贴板内容后退出
kf c

# 4. 递归扫描并修复当前目录及子目录下所有 Markdown 文件
kf .

# 5. 修复指定文件或目录
kf README.md docs/

# 6. 仅预览将被修复的文件与数量，不实际写入磁盘
kf . --dry

# 7. CI 检测模式（发现未修复链接时返回退出码 1）
kf . --check
```

### 子命令一览

| 子命令 | 简写/别名 | 说明 |
| --- | --- | --- |
| *(无参数)* | `w`、`watch` | 启动剪贴板实时自动修复（未传路径时的默认行为） |
| `c` | `clip` | 单次修复当前剪贴板内容后退出 |
| `f` | `fix` | 显式以文件修复模式处理当前目录或指定路径 |

### 命令行参数一览

| 参数 | 说明 | 默认值 |
| --- | --- | --- |
| `-w, --watch` | 持续监听剪贴板变化并自动修复 | `true` *(无路径时)* |
| `-c, --clip` | 立刻修复一次当前剪贴板后退出 | `false` |
| `-C, --code, --code-only` | 仅修复围栏代码块与行内代码中的链接 | `false` |
| `--interval <ms>` | 剪贴板检测间隔（毫秒，最小 `50`） | `250` |
| `--check` | 仅检测不修改文件；若发现问题则返回退出码 `1` | `false` |
| `--dry, --dry-run` | 预览将会修改的内容，不写入磁盘或剪贴板 | `false` |
| `--ext <list>` | 指定扫描的文件后缀，英文逗号分隔 | `.md,.mdx,.markdown` |
| `--ignore <list>` | 额外忽略的目录名，英文逗号分隔 | — |
| `-q, --quiet` | 静默模式，隐藏常规输出日志 | `false` |
| `-v, --version` | 查看当前版本号 | — |
| `-h, --help` | 查看帮助说明 | — |

## 代码调用（API）

```typescript
import {
  fixMarkdownText,
  fixFile,
  fixTargets,
  fixClipboard,
  watchClipboard,
} from 'kuaifix';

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

// 4. 单次修复当前剪贴板
const clipResult = fixClipboard({ codeOnly: false });
console.log(clipResult);

// 5. 后台监听剪贴板变化并自动修复
const stop = watchClipboard({
  codeOnly: false,
  interval: 250,
  onReady: () => console.log('开始监听剪贴板...'),
  onFix: ({ count }) => console.log(`已自动修复 ${count} 处链接`),
  onError: (err) => console.error(err),
});

// 需要停止监听时调用 stop()
```

## 本地测试

```bash
npm test
```

## 开源协议

[MIT](./LICENSE) © 2026 GallantTarry
