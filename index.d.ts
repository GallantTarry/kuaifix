export declare const DEFAULT_EXTENSIONS: string[];
export declare const DEFAULT_IGNORE_DIRS: string[];
export declare const SELF_LINK_REGEX: RegExp;

export interface FixTextOptions {
    codeOnly?: boolean;
}

export interface FixTextResult {
    content: string;
    count: number;
}

export interface FixFileOptions extends FixTextOptions {
    dryRun?: boolean;
}

export interface FixFileResult {
    filePath: string;
    changed: boolean;
    count: number;
}

export interface FixTargetsOptions extends FixFileOptions {
    extensions?: string[];
    ignoreDirs?: string[];
}

export interface FixTargetsReport {
    filesScanned: number;
    filesChanged: number;
    totalReplacements: number;
    results: FixFileResult[];
    missing: string[];
}

export interface FixClipboardResult {
    changed: boolean;
    count: number;
    content: string;
}

export interface WatchClipboardOptions extends FixTextOptions {
    interval?: number;
    onReady?: () => void;
    onFix?: (event: { count: number; content: string }) => void;
    onError?: (err: Error) => void;
}

export declare function fixMarkdownText(
    content: string,
    options?: FixTextOptions
): FixTextResult;

export declare function fixFile(
    filePath: string,
    options?: FixFileOptions
): FixFileResult;

export declare function fixTargets(
    targets?: string[],
    options?: FixTargetsOptions
): FixTargetsReport;

export declare function readClipboard(): string;
export declare function writeClipboard(text: string): void;
export declare function fixClipboard(
    options?: FixFileOptions
): FixClipboardResult;
export declare function watchClipboard(
    options?: WatchClipboardOptions
): () => void;