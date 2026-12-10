import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fixMarkdownText, fixTargets } from './index.js';
import { parseArgs } from './cli.js';

const FENCE = '`'.repeat(3);

test('unwraps redundant self-linked http and https URLs', () => {
    const input = [
        "const res = await fetch('[https://api.example.com/users](https://api.example.com/users)');",
        'Visit [http://localhost:3000](http://localhost:3000) for preview.',
    ].join('\n');

    const expected = [
        "const res = await fetch('https://api.example.com/users');",
        'Visit http://localhost:3000 for preview.',
    ].join('\n');

    const result = fixMarkdownText(input);
    assert.equal(result.count, 2);
    assert.equal(result.content, expected);
});

test('preserves normal titled links and Markdown images', () => {
    const input = [
        'See [Official Docs](https://example.com) and [https://a.com](https://b.com).',
        '![https://example.com/logo.png](https://example.com/logo.png)',
    ].join('\n');

    const result = fixMarkdownText(input);
    assert.equal(result.count, 0);
    assert.equal(result.content, input);
});

test('codeOnly mode only touches fenced code blocks and inline code', () => {
    const input = [
        'Prose link: [https://prose.example.com](https://prose.example.com)',
        'Inline code: `[https://inline.example.com](https://inline.example.com)`',
        `${FENCE}js`,
        "fetch('[https://code.example.com](https://code.example.com)');",
        FENCE,
    ].join('\n');

    const expected = [
        'Prose link: [https://prose.example.com](https://prose.example.com)',
        'Inline code: `https://inline.example.com`',
        `${FENCE}js`,
        "fetch('https://code.example.com');",
        FENCE,
    ].join('\n');

    const result = fixMarkdownText(input, { codeOnly: true });
    assert.equal(result.count, 2);
    assert.equal(result.content, expected);
});

test('recursively fixes markdown files and ignores node_modules', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kuaifix-'));
    try {
        const docsDir = path.join(tmpDir, 'docs');
        const nmDir = path.join(tmpDir, 'node_modules');
        fs.mkdirSync(docsDir, { recursive: true });
        fs.mkdirSync(nmDir, { recursive: true });

        const docFile = path.join(docsDir, 'demo.md');
        const nmFile = path.join(nmDir, 'ignored.md');

        fs.writeFileSync(docFile, "fetch('[https://example.com](https://example.com)')", 'utf8');
        fs.writeFileSync(nmFile, "fetch('[https://example.com](https://example.com)')", 'utf8');

        const dryReport = fixTargets([tmpDir], { dryRun: true });
        assert.equal(dryReport.filesChanged, 1);
        assert.equal(dryReport.totalReplacements, 1);
        assert.match(fs.readFileSync(docFile, 'utf8'), /\]\(/);

        const writeReport = fixTargets([tmpDir]);
        assert.equal(writeReport.filesChanged, 1);
        assert.equal(fs.readFileSync(docFile, 'utf8'), "fetch('https://example.com')");
        assert.match(fs.readFileSync(nmFile, 'utf8'), /\]\(/);
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

test('CLI short syntax routes watch, clip, and file modes properly', () => {
    assert.equal(parseArgs([]).mode, 'watch');
    assert.deepEqual(
        { mode: parseArgs(['-C']).mode, codeOnly: parseArgs(['-C']).codeOnly },
        { mode: 'watch', codeOnly: true }
    );
    assert.equal(parseArgs(['c']).mode, 'clip');
    assert.equal(parseArgs(['clip', '--code']).mode, 'clip');
    assert.equal(parseArgs(['.']).mode, 'files');
    assert.deepEqual(parseArgs(['docs/', 'README.md']).targets, ['docs/', 'README.md']);
    assert.equal(parseArgs(['--check']).mode, 'files');
});