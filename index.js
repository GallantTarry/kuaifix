import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_EXTENSIONS = ['.md', '.mdx', '.markdown'];
export const DEFAULT_IGNORE_DIRS = [
    '.git',
    'node_modules',
    'dist',
    'build',
    '.idea',
    '.vscode',
    '.next',
    '.nuxt',
    'coverage',
];

// 匹配 [http(s)://url](完全相同的url)，同时跳过 Markdown 图片语法 ![url](url)
export const SELF_LINK_REGEX = /(?<!!)\[(https?:\/\/[^\s\]]+)\]\(\1\)/g;

function replaceSelfLinks(text) {
    let count = 0;
    const content = text.replace(SELF_LINK_REGEX, (_, url) => {
        count += 1;
        return url;
    });
    return { content, count };
}

function fixCodeOnly(markdown) {
    const parts = markdown.split(/(\r?\n)/);
    let inFence = false;
    let fenceChar = '';
    let fenceLen = 0;
    let totalCount = 0;

    for (let i = 0; i < parts.length; i += 2) {
        const line = parts[i];
        if (!inFence) {
            const openMatch = line.match(/^\s*(`{3,}(?=[^`]*$)|~{3,})/);
            if (openMatch) {
                inFence = true;
                fenceChar = openMatch[1][0];
                fenceLen = openMatch[1].length;
                continue;
            }
            // 处理行内代码 `...`
            parts[i] = line.replace(/(`+)([^`]+?)\1/g, (full, ticks, inner) => {
                const res = replaceSelfLinks(inner);
                totalCount += res.count;
                return `${ticks}${res.content}${ticks}`;
            });
        } else {
            const closeRegex = new RegExp(`^\\s*${fenceChar}{${fenceLen},}\\s*$`);
            if (closeRegex.test(line)) {
                inFence = false;
                fenceChar = '';
                fenceLen = 0;
                continue;
            }
            const res = replaceSelfLinks(line);
            totalCount += res.count;
            parts[i] = res.content;
        }
    }

    return {
        content: parts.join(''),
        count: totalCount,
    };
}

export function fixMarkdownText(content, options = {}) {
    const { codeOnly = false } = options;
    return codeOnly ? fixCodeOnly(content) : replaceSelfLinks(content);
}

export function fixFile(filePath, options = {}) {
    const { codeOnly = false, dryRun = false } = options;
    const raw = fs.readFileSync(filePath, 'utf8');
    const { content, count } = fixMarkdownText(raw, { codeOnly });
    const changed = count > 0 && content !== raw;

    if (changed && !dryRun) {
        fs.writeFileSync(filePath, content, 'utf8');
    }

    return { filePath, changed, count };
}

function normalizeExtensions(extensions) {
    return new Set(
        extensions.map((ext) => {
            const trimmed = ext.trim().toLowerCase();
            return trimmed.startsWith('.') ? trimmed : `.${trimmed}`;
        })
    );
}

function hasAllowedExtension(filePath, extSet) {
    return extSet.has(path.extname(filePath).toLowerCase());
}

export function fixTargets(targets = ['.'], options = {}) {
    const {
        codeOnly = false,
        dryRun = false,
        extensions = DEFAULT_EXTENSIONS,
        ignoreDirs = DEFAULT_IGNORE_DIRS,
    } = options;

    const extSet = normalizeExtensions(extensions);
    const ignoreSet = new Set(ignoreDirs);
    const visited = new Set();
    const results = [];
    const missing = [];

    function walk(target) {
        if (!fs.existsSync(target)) {
            missing.push(target);
            return;
        }

        const resolved = path.resolve(target);
        if (visited.has(resolved)) return;
        visited.add(resolved);

        const stat = fs.statSync(target);
        if (stat.isFile()) {
            if (hasAllowedExtension(target, extSet)) {
                results.push(fixFile(target, { codeOnly, dryRun }));
            }
            return;
        }

        if (stat.isDirectory()) {
            for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
                if (entry.isDirectory() && ignoreSet.has(entry.name)) {
                    continue;
                }
                const nextPath = path.join(target, entry.name);
                if (entry.isDirectory()) {
                    walk(nextPath);
                } else if (entry.isFile() && hasAllowedExtension(entry.name, extSet)) {
                    results.push(fixFile(nextPath, { codeOnly, dryRun }));
                }
            }
        }
    }

    const list = targets.length > 0 ? targets : ['.'];
    for (const target of list) {
        walk(target);
    }

    const filesChanged = results.filter((r) => r.changed).length;
    const totalReplacements = results.reduce((sum, r) => sum + r.count, 0);

    return {
        filesScanned: results.length,
        filesChanged,
        totalReplacements,
        results,
        missing,
    };
}

export {
    readClipboard,
    writeClipboard,
    fixClipboard,
    watchClipboard,
} from './clipboard.js';