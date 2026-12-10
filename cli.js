#!/usr/bin/env node
import fs from 'node:fs';
import {
    DEFAULT_EXTENSIONS,
    DEFAULT_IGNORE_DIRS,
    fixTargets,
} from './index.js';

const pkg = JSON.parse(
    fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8')
);

const HELP_TEXT = `
fix-md-url v${pkg.version}
Unwrap redundant self-linked URLs like [https://...](https://...) in Markdown files.

Usage:
  fix-md-url [paths...] [options]

Options:
  --check           Check files without modifying them (exits with code 1 if issues found)
  --dry-run         Preview changes without writing to disk
  --code-only       Only fix URLs inside fenced code blocks and inline code spans
  --ext <list>      Comma-separated file extensions (default: ${DEFAULT_EXTENSIONS.join(',')})
  --ignore <list>   Comma-separated extra directory names to ignore
  -q, --quiet       Suppress per-file output
  -v, --version     Show version number
  -h, --help        Show this help message

Examples:
  fix-md-url
  fix-md-url docs/ README.md
  fix-md-url --code-only
  fix-md-url --check
`.trim();

function parseArgs(argv) {
    const options = {
        targets: [],
        check: false,
        dryRun: false,
        codeOnly: false,
        quiet: false,
        help: false,
        version: false,
        extensions: [...DEFAULT_EXTENSIONS],
        ignoreDirs: [...DEFAULT_IGNORE_DIRS],
    };

    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === '-h' || arg === '--help') {
            options.help = true;
        } else if (arg === '-v' || arg === '--version') {
            options.version = true;
        } else if (arg === '--check') {
            options.check = true;
            options.dryRun = true;
        } else if (arg === '--dry-run') {
            options.dryRun = true;
        } else if (arg === '--code-only') {
            options.codeOnly = true;
        } else if (arg === '-q' || arg === '--quiet') {
            options.quiet = true;
        } else if (arg === '--ext') {
            const value = argv[++i];
            if (!value) throw new Error('Missing value for --ext');
            options.extensions = value.split(',').filter(Boolean);
        } else if (arg === '--ignore') {
            const value = argv[++i];
            if (!value) throw new Error('Missing value for --ignore');
            options.ignoreDirs.push(...value.split(',').map((s) => s.trim()).filter(Boolean));
        } else if (arg.startsWith('-')) {
            throw new Error(`Unknown option: ${arg}`);
        } else {
            options.targets.push(arg);
        }
    }

    return options;
}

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
        process.exit(0);
    }

    const action = opts.dryRun ? 'Found' : 'Fixed';
    console.log(
        `${action} ${report.totalReplacements} URL(s) across ${report.filesChanged} of ${report.filesScanned} file(s).`
    );

    if (opts.check) {
        process.exit(1);
    }
} catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
}
