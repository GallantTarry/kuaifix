import { spawn, spawnSync } from 'node:child_process';
import { fixMarkdownText } from './index.js';

const MAX_BUFFER = 20 * 1024 * 1024; // 20MB，支持超长 Markdown 文档

function encodePowerShell(script) {
    return Buffer.from(script, 'utf16le').toString('base64');
}

function extractClixmlErrors(xml) {
    return [...xml.matchAll(/<S S="Error">([\s\S]*?)<\/S>/g)]
        .map((m) =>
            m[1]
                .replace(/_x000D__x000A_|_x000A_|_x000D_/g, '\n')
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>')
                .replace(/&quot;/g, '"')
                .replace(/&apos;/g, "'")
                .replace(/&amp;/g, '&')
                .trim()
        )
        .filter(Boolean)
        .join('\n');
}

function parseStderrMessage(raw) {
    const cleaned = (raw ?? '').replace(/^#<\s*CLIXML\r?\n?/gm, '').trim();
    if (!cleaned) return '';
    if (cleaned.startsWith('<Objs')) {
        return extractClixmlErrors(cleaned);
    }
    return cleaned;
}

function isEmptyLinuxClipboardError(msg) {
    return /nothing is copied|no suitable type|target .* not available|clipboard is empty/i.test(
        msg ?? ''
    );
}

function runSync(cmd, args, input) {
    const res = spawnSync(cmd, args, {
        input,
        encoding: 'utf8',
        windowsHide: true,
        maxBuffer: MAX_BUFFER,
    });
    if (res.error) throw res.error;
    if (res.status !== 0) {
        const msg =
            parseStderrMessage(res.stderr) ||
            `${cmd} exited with code ${res.status}`;
        throw new Error(msg);
    }
    return res.stdout ?? '';
}

function runLinuxClipboard(mode, input) {
    const exec = () => {
        if (process.env.WAYLAND_DISPLAY) {
            return mode === 'read'
                ? runSync('wl-paste', ['--no-newline'])
                : runSync('wl-copy', [], input);
        }
        try {
            return mode === 'read'
                ? runSync('xclip', ['-o', '-selection', 'clipboard'])
                : runSync('xclip', ['-selection', 'clipboard'], input);
        } catch (err) {
            if (err.code !== 'ENOENT') throw err;
            return mode === 'read'
                ? runSync('xsel', ['--clipboard', '--output'])
                : runSync('xsel', ['--clipboard', '--input'], input);
        }
    };

    try {
        return exec();
    } catch (err) {
        if (mode === 'read' && isEmptyLinuxClipboardError(err.message)) {
            return '';
        }
        throw err;
    }
}

const WIN_READ_SCRIPT = `
$ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Windows.Forms
for ($i = 0; $i -lt 3; $i++) {
    try {
        if ([System.Windows.Forms.Clipboard]::ContainsText()) {
            $t = [System.Windows.Forms.Clipboard]::GetText()
            $b64 = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($t))
            [Console]::Out.Write($b64)
        }
        break
    } catch {
        Start-Sleep -Milliseconds 40
    }
}
`;

const WIN_WRITE_SCRIPT = `
$ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Windows.Forms
$b64 = [Console]::In.ReadToEnd().Trim()
if ($b64.Length -gt 0) {
    $text = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($b64))
    for ($i = 0; $i -lt 5; $i++) {
        try {
            [System.Windows.Forms.Clipboard]::SetText($text)
            break
        } catch {
            Start-Sleep -Milliseconds 40
        }
    }
}
`;

export function readClipboard() {
    if (process.platform === 'win32') {
        const b64 = runSync('powershell.exe', [
            '-NoProfile',
            '-NonInteractive',
            '-STA',
            '-EncodedCommand',
            encodePowerShell(WIN_READ_SCRIPT),
        ]).trim();
        return b64 ? Buffer.from(b64, 'base64').toString('utf8') : '';
    }
    if (process.platform === 'darwin') {
        return runSync('pbpaste', []);
    }
    return runLinuxClipboard('read');
}

export function writeClipboard(text) {
    if (!text) return;
    if (process.platform === 'win32') {
        const b64 = Buffer.from(text, 'utf8').toString('base64');
        runSync(
            'powershell.exe',
            [
                '-NoProfile',
                '-NonInteractive',
                '-STA',
                '-EncodedCommand',
                encodePowerShell(WIN_WRITE_SCRIPT),
            ],
            b64
        );
        return;
    }
    if (process.platform === 'darwin') {
        runSync('pbcopy', [], text);
        return;
    }
    runLinuxClipboard('write', text);
}

/** 单次读取并修复当前剪贴板 */
export function fixClipboard(options = {}) {
    const { codeOnly = false, dryRun = false } = options;
    const raw = readClipboard();
    if (!raw) {
        return { changed: false, count: 0, content: '' };
    }

    const { content, count } = fixMarkdownText(raw, { codeOnly });
    const changed = count > 0 && content !== raw;
    if (changed && !dryRun) {
        writeClipboard(content);
    }

    return { changed, count, content };
}

function buildWinWatchScript(interval) {
    return `
$ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @"
using System.Runtime.InteropServices;
public static class KfWin32 {
    [DllImport("user32.dll")]
    public static extern uint GetClipboardSequenceNumber();
}
"@
$lastSeq = [KfWin32]::GetClipboardSequenceNumber()
[Console]::Out.WriteLine("READY")
[Console]::Out.Flush()
while ($true) {
    Start-Sleep -Milliseconds ${interval}
    $seq = [KfWin32]::GetClipboardSequenceNumber()
    if ($seq -ne $lastSeq) {
        for ($i = 0; $i -lt 4; $i++) {
            try {
                if ([System.Windows.Forms.Clipboard]::ContainsText()) {
                    $t = [System.Windows.Forms.Clipboard]::GetText()
                    $b64 = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($t))
                    [Console]::Out.WriteLine("CLIP:$b64")
                    [Console]::Out.Flush()
                }
                break
            } catch {
                Start-Sleep -Milliseconds 40
            }
        }
        $lastSeq = $seq
    }
}
`;
}

/** 后台监听剪贴板变化并自动修复，返回 stop() 函数 */
export function watchClipboard(options = {}) {
    const {
        codeOnly = false,
        interval = 250,
        onReady,
        onFix,
        onError,
    } = options;

    let lastWritten = '';
    let stopped = false;

    function handleText(raw) {
        if (stopped || !raw) return;
        if (raw === lastWritten) return;

        const { content, count } = fixMarkdownText(raw, { codeOnly });
        if (count > 0 && content !== raw) {
            lastWritten = content;
            try {
                writeClipboard(content);
                onFix?.({ count, content });
            } catch (err) {
                lastWritten = '';
                onError?.(err);
            }
        } else {
            lastWritten = '';
        }
    }

    if (process.platform === 'win32') {
        const child = spawn(
            'powershell.exe',
            [
                '-NoProfile',
                '-NonInteractive',
                '-STA',
                '-EncodedCommand',
                encodePowerShell(buildWinWatchScript(interval)),
            ],
            {
                stdio: ['ignore', 'pipe', 'pipe'],
                windowsHide: true,
            }
        );

        let buffer = '';
        child.stdout.setEncoding('utf8');
        child.stdout.on('data', (chunk) => {
            buffer += chunk;
            const lines = buffer.split(/\r?\n/);
            buffer = lines.pop() ?? '';

            for (const line of lines) {
                if (line === 'READY') {
                    onReady?.();
                } else if (line.startsWith('CLIP:')) {
                    const b64 = line.slice(5);
                    if (!b64) continue;
                    const text = Buffer.from(b64, 'base64').toString('utf8');
                    handleText(text);
                }
            }
        });

        let stderrBuffer = '';
        child.stderr.setEncoding('utf8');
        child.stderr.on('data', (chunk) => {
            if (stopped) return;
            stderrBuffer += chunk;
            stderrBuffer = stderrBuffer.replace(/^#<\s*CLIXML\r?\n?/gm, '');

            while (stderrBuffer.length > 0) {
                const trimmedStart = stderrBuffer.trimStart();
                if (!trimmedStart) {
                    stderrBuffer = '';
                    break;
                }

                if (trimmedStart.startsWith('<Objs')) {
                    const endIdx = stderrBuffer.indexOf('</Objs>');
                    if (endIdx === -1) break;

                    const xmlBlock = stderrBuffer.slice(
                        0,
                        endIdx + '</Objs>'.length
                    );
                    stderrBuffer = stderrBuffer.slice(
                        endIdx + '</Objs>'.length
                    );

                    const errMsg = extractClixmlErrors(xmlBlock);
                    if (errMsg) {
                        onError?.(new Error(errMsg));
                    }
                    continue;
                }

                const nlIdx = stderrBuffer.indexOf('\n');
                if (nlIdx === -1) break;

                const line = stderrBuffer.slice(0, nlIdx).trim();
                stderrBuffer = stderrBuffer.slice(nlIdx + 1);
                if (line && !/^#<\s*CLIXML$/.test(line)) {
                    onError?.(new Error(line));
                }
            }
        });

        child.stderr.on('end', () => {
            if (stopped) return;
            const errMsg = parseStderrMessage(stderrBuffer);
            stderrBuffer = '';
            if (errMsg) {
                onError?.(new Error(errMsg));
            }
        });

        child.on('error', (err) => {
            if (!stopped) onError?.(err);
        });

        child.on('exit', (code, signal) => {
            if (!stopped && code !== 0) {
                onError?.(
                    new Error(
                        `Clipboard watcher exited unexpectedly (code: ${code ?? 'null'}, signal: ${signal ?? 'none'})`
                    )
                );
            }
        });

        return () => {
            stopped = true;
            if (!child.killed) {
                child.kill();
            }
        };
    }

    // macOS / Linux 轻量轮询模式
    let lastSeen = '';
    let busy = false;
    try {
        lastSeen = readClipboard();
    } catch {
        // 忽略启动时剪贴板为空或非文本的情况
    }
    queueMicrotask(() => onReady?.());

    const timer = setInterval(() => {
        if (stopped || busy) return;
        busy = true;
        try {
            const current = readClipboard();
            if (current && current !== lastSeen) {
                lastSeen = current;
                handleText(current);
                if (lastWritten) {
                    lastSeen = lastWritten;
                }
            }
        } catch (err) {
            onError?.(err);
        } finally {
            busy = false;
        }
    }, interval);

    return () => {
        stopped = true;
        clearInterval(timer);
    };
}