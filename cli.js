#!/usr/bin/env node
import fs from 'node:fs';
import {
    DEFAULT_EXTENSIONS,
    DEFAULT_IGNORE_DIRS,
    fixClipboard,
    fixTargets,
    watchClipboard,
} from './index.js';

const pkg = JSON.parse(
    fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8')
);

const HELP_TEXT = `
kuaifix (kf) v${pkg.version}
Auto-fix redundant self-linked URLs like [https://...](https://...) in your clipboard or Markdown files.

Usage:
  kf                          Watch clipboard and auto-fix on copy (default)
  kf c | clip                 Fix current clipboard content once
  kf <paths...> [options]     Fix Markdown files or directories (e.g. kf . or kf docs/)

Options:
  -w, --watch                 Watch clipboard continuously
  -c, --clip                  Fix current clipboard once and exit
  -C, --code, --code-only     Only fix URLs inside fenced code blocks and inline code
  --interval <ms>             Clipboard check interval in ms (default: 250)
  --check                     Check files without modifying (exits with code 1 if issues found)
  --dry, --dry-run            Preview changes without writing
  --ext <list>                Comma-separated file extensions (default: ${DEFAULT_EXTENSIONS.join(',')})
  --ignore <list>             Comma-separated extra directory names to ignore
  -q, --quiet                 Suppress normal log output
  -v, --version               Show version number
  -h, --help                  Show this help message

Examples:
  kf                          Start live clipboard auto-fixer
  kf -C                       Watch clipboard (code blocks & inline code only)
  kf c                        Fix clipboard right now
  kf .                        Fix all Markdown files in current directory
  kf docs/ README.md          Fix specific paths
  kf . --check                CI check mode
`.trim();

function formatTime() {
    return new Date().toTimeString().slice(0, 8);
}

export function parseArgs(argv) {
    const options = {
        mode: null, // 'watch' | 'clip' | 'files'
        targets: [],
        check: false,
        dryRun: false,
        codeOnly: false,
        quiet: false,
        help: false,
        version: false,
        interval: 250,
        extensions: [...DEFAULT_EXTENSIONS],
        ignoreDirs: [...DEFAULT_IGNORE_DIRS],
    };

    let hasFileOnlyFlags = false;

    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];

        if (arg === '-h' || arg === '--help') {
            options.help = true;
        } else if (arg === '-v' || arg === '--version') {
            options.version = true;
        } else if (arg === '-w' || arg === '--watch') {
            if (options.mode === 'clip') throw new Error('Cannot combine --watch and --clip');
            options.mode = 'watch';
        } else if (arg === '-c' || arg === '--clip') {
            if (options.mode === 'watch') throw new Error('Cannot combine --watch and --clip');
            options.mode = 'clip';
        } else if (arg === '-C' || arg === '--code' || arg === '--code-only') {
            options.codeOnly = true;
        } else if (arg === '--check') {
            options.check = true;
            options.dryRun = true;
            hasFileOnlyFlags = true;
        } else if (arg === '--dry' || arg === '--dry-run') {
            options.dryRun = true;
        } else if (arg === '-q' || arg === '--quiet') {
            options.quiet = true;
        } else if (arg === '--interval') {
            const value = argv[++i];
            const ms = Number(value);
            if (!value || !Number.isFinite(ms) || ms < 50) {
                throw new Error('Invalid value for --interval (must be >= 50)');
            }
            options.interval = Math.round(ms);
        } else if (arg === '--ext') {
            const value = argv[++i];
            if (!value) throw new Error('Missing value for --ext');
            options.extensions = value.split(',').filter(Boolean);
            hasFileOnlyFlags = true;
        } else if (arg === '--ignore') {
            const value = argv[++i];
            if (!value) throw new Error('Missing value for --ignore');
            options.ignoreDirs.push(
                ...value.split(',').map((s) => s.trim()).filter(Boolean)
            );
            hasFileOnlyFlags = true;
        } else if (arg.startsWith('-')) {
            throw new Error(`Unknown option: ${arg}`);
        } else if (
            options.mode === null &&
            options.targets.length === 0 &&
            !fs.existsSync(arg)
        ) {
            if (arg === 'w' || arg === 'watch') {
                options.mode = 'watch';
            } else if (arg === 'c' || arg === 'clip') {
                options.mode = 'clip';
            } else if (arg === 'f' || arg === 'fix') {
                options.mode = 'files';
            } else {
                options.targets.push(arg);
            }
        } else {
            options.targets.push(arg);
        }
    }

    if (!options.mode) {
        if (options.targets.length > 0 || hasFileOnlyFlags) {
            options.mode = 'files';
        } else {
            options.mode = 'watch';
        }
    }

    return options;
}

function runWatchMode(opts) {
    const scope = opts.codeOnly ? ' (code-only)' : '';
    if (!opts.quiet) {
        console.log(`kuaifix v${pkg.version} — starting clipboard watcher${scope}...`);
    }

    const stop = watchClipboard({
        codeOnly: opts.codeOnly,
        interval: opts.interval,
        onReady: () => {
            if (!opts.quiet) {
                console.log(
                    `✔ Watching clipboard${scope}. Copy Markdown as usual; Ctrl+V will paste clean URLs. Press Ctrl+C to stop.`
                );
            }
        },
        onFix: ({ count }) => {
            if (!opts.quiet) {
                console.log(`[${formatTime()}] ✔ Fixed ${count} URL(s) in clipboard`);
            }
        },
        onError: (err) => {
            console.error(`[${formatTime()}] ⚠ Clipboard error: ${err.message}`);
        },
    });

    const shutdown = () => {
        stop();
        if (!opts.quiet) {
            console.log('\nStopped kuaifix clipboard watcher.');
        }
        process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
}

function runClipMode(opts) {
    const res = fixClipboard({
        codeOnly: opts.codeOnly,
        dryRun: opts.dryRun,
    });

    if (!res.changed) {
        if (!opts.quiet) {
            console.log('Clipboard is clean. No redundant URLs found.');
        }
        return;
    }

    const action = opts.dryRun ? 'Would fix' : 'Fixed';
    if (!opts.quiet) {
        console.log(`✔ ${action} ${res.count} URL(s) in clipboard.`);
    }
}

function runFilesMode(opts) {
    const report = fixTargets(opts.targets, {
        codeOnly: opts.codeOnly,
        dryRun: opts.dryRun,
        extensions: opts.extensions,
        ignoreDirs: opts.ignoreDirs,
    });

    for (const missingPath of report.missing) {
        console.warn(`⚠ Path not found: ${missingPath}`);
    }

    if (!opts.quiet) {
        for (const item of report.results) {
            if (item.changed) {
                const prefix = opts.dryRun ? '• Would fix' : '✔ Fixed';
                console.log(`${prefix}: ${item.filePath} (${item.count})`);
            }
        }
    }

    if (report.filesChanged === 0) {
        if (!opts.quiet) {
            console.log(`Scanned ${report.filesScanned} file(s). No redundant URLs found.`);
        }
        return;
    }

    if (!opts.quiet) {
        const action = opts.dryRun ? 'Found' : 'Fixed';
        console.log(
            `${action} ${report.totalReplacements} URL(s) across ${report.filesChanged} of ${report.filesScanned} file(s).`
        );
    }

    if (opts.check) {
        process.exit(1);
    }
}

const isDirectRun = (() => {
    try {
        return (
            Boolean(process.argv[1]) &&
            fs.realpathSync.native(process.argv[1]) ===
            fs.realpathSync.native(new URL(import.meta.url))
        );
    } catch {
        return false;
    }
})();

if (isDirectRun) {
    try {
        const opts = parseArgs(process.argv.slice(2));

        if (opts.help) {
            console.log(HELP_TEXT);
            process.exit(0);
        }

        if (opts.version) {
            console.log(pkg.version);
            process.exit(0);
        }

        if (opts.mode === 'watch') {
            runWatchMode(opts);
        } else if (opts.mode === 'clip') {
            runClipMode(opts);
        } else {
            runFilesMode(opts);
        }
    } catch (err) {
        console.error(`Error: ${err.message}`);
        process.exit(1);
    }
}