export declare const DEFAULT_EXTENSIONS: string[];
export declare const DEFAULT_IGNORE_DIRS: string[];
export declare const SELF_LINK_REGEX: RegExp;

export interface FixTextOptions {
    /** Only unwrap URLs inside fenced code blocks and inline code spans. */
    codeOnly?: boolean;
}

export interface FixTextResult {
    /** Transformed Markdown content. */
    content: string;
    /** Number of unwrapped self-linked URLs. */
    count: number;
}

export interface FixFileOptions extends FixTextOptions {
    /** Preview changes without writing back to disk. */
    dryRun?: boolean;
}

export interface FixFileResult {
    filePath: string;
    changed: boolean;
    count: number;
}

export interface FixTargetsOptions extends FixFileOptions {
    /** File extensions to scan (default: ['.md', '.mdx', '.markdown']). */
    extensions?: string[];
    /** Directory names to skip while scanning recursively. */
    ignoreDirs?: string[];
}

export interface FixTargetsReport {
    filesScanned: number;
    filesChanged: number;
    totalReplacements: number;
    results: FixFileResult[];
    missing: string[];
}

/**
 * Unwrap redundant self-linked URLs in raw Markdown text.
 */
export declare function fixMarkdownText(
    content: string,
    options?: FixTextOptions
): FixTextResult;

/**
 * Fix a single Markdown file on disk.
 */
export declare function fixFile(
    filePath: string,
    options?: FixFileOptions
): FixFileResult;

/**
 * Recursively scan and fix target files or directories.
 */
export declare function fixTargets(
    targets?: string[],
    options?: FixTargetsOptions
): FixTargetsReport;