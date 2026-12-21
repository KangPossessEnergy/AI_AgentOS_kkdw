/**
 * 仅清洗当前步骤提供的命令、文件摘要和补丁，不访问工作区或执行命令。
 * @author Codex
 * @date 2026-12-21
 */
import { posix, win32 } from 'node:path';

import type { ActivityFile, ActivityStep } from '../../shared/activity.js';

/** 工具开始和完成事件可公开的字段。 */
export type ActivityDetails = Pick<ActivityStep, 'command' | 'files' | 'exitCode' | 'outcome'>;
// 共用上层提供的实际凭据清单，清洗器本身不读取运行环境。
type Redact = (text: string, limit?: number) => string;

const MAX_COMMAND = 8_000;
const MAX_FILE = 32_000;
const MAX_STEP = 48_000;
const MAX_PATH = 512;
const MAX_FILES = 40;
const TRUNCATED = '…[已截断]';
const OUTSIDE = '[工作区外文件]';
const PRIVATE_KEY = /-----\s*(?:BEGIN|END) [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?\s*-----/i;
const SENSITIVE_PATH =
  /(?:^|\/)(?:\.env(?:rc|\..*)?|\.npmrc|\.pypirc|\.netrc|\.git-credentials|\.docker\/config\.json|\.(?:ssh|aws|gnupg|git|kube)|id_(?:rsa|dsa|ecdsa|ed25519)(?:\..*)?|(?:credentials?|secrets?|auth)(?:\.(?:json|ya?ml|ini|toml|conf|txt|env))?|[^/]+\.(?:pem|key|p12|pfx|jks|keystore))(?:\/|$)/i;
// 跨行赋值无法安全判断值的结束位置，整块隐藏，避免只遮住 diff 行首的加号。
const SPLIT_CREDENTIAL =
  /(?:password|passwd|passphrase|api[-_]?key|access[-_]?key|token|secret(?:[-_]?key)?|private[-_]?key|authorization)["']?[ \t]*(?:[:=][ \t]*\\?|\\)[ \t]*\r?\n/i;
const KINDS = new Set(['add', 'update', 'delete', 'move', 'unknown']);
const OUTCOMES = new Set(['running', 'succeeded', 'failed', 'unknown']);

// 支持带引号的参数和 shell 转义，避免只隐藏含空格密钥的第一个单词。
const CREDENTIAL =
  /((?:--[\w.-]{0,64}(?:pass(?:word|wd|phrase)?|pwd|api[-_]?key|access[-_]?key|token|secret(?:[-_]?key)?|private[-_]?key|auth|user|cookie)|(?:^|\s)-u)(?:[ \t]+|=)|\b[\w.-]{0,64}(?:password|passwd|passphrase|pwd|api[-_]?key|access[-_]?key|token|secret(?:[-_]?key)?|private[-_]?key|signature|credential|auth|jwt)["']?[ \t]*[:=][ \t]*)(?:"(?:\\.|[^"\\\n])*"?|'[^'\n]*'?|(?:\\.|[^\s;|&\\])+)/gim;

// 凭据既可能出现在命令参数，也可能在补丁的新增、删除或上下文行中。
function cleanText(text: string, workspaceDir: string, redact: Redact): string {
  const root = workspaceDir.replace(/[\\/]+$/, '');
  const relativeText = root
    ? text.replaceAll(root + '/', './').replaceAll(root + '\\', './')
    : text;
  const masked = relativeText
    .replace(/(\b[a-z][a-z0-9+.-]{0,20}:\/\/)[^\s"'\/<>]+@/gi, '$1[已隐藏]@')
    .replace(
      /\b(Authorization|Proxy-Authorization|Cookie|Set-Cookie)["']?[ \t]*[:=][ \t]*(?:"(?:\\.|[^"\\\n])*"?|'[^'\n]*'?|[^\r\n"']+)/gi,
      '$1: [已隐藏]',
    )
    .replace(/\b(Bearer|Basic)\s+[^\s"'\x60;|&]+/gi, '$1 [已隐藏]')
    .replace(
      /\b(?:gh[opusr]_|github_pat_|glpat-|xox[baprs]-|sk-)[\w-]{8,}|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b|\beyJ[\w-]+\.[\w-]+\.[\w-]+/g,
      '[已隐藏]',
    )
    .replace(CREDENTIAL, '$1[已隐藏]');
  // 统一调用工作空间脱敏器。先处理完整文本，再按该文件剩余配额截断。
  return redact(masked, Number.MAX_SAFE_INTEGER);
}

// 严格按字符额度裁剪，避免把一个 emoji 从代理对中间切开。
function clip(text: string, limit: number): string {
  if (text.length <= limit) return text;
  if (limit < TRUNCATED.length) return '';
  const head = text.slice(0, limit - TRUNCATED.length).replace(/[\uD800-\uDBFF]$/, '');
  return head + TRUNCATED;
}

// 这里只做词法归一化，不跟随符号链接，也不从任何路径读取文件。
function displayPath(input: string, workspaceDir: string): string {
  const path = input.replaceAll('\\', '/');
  if (!path || /[\x00-\x1f]|^(?:~|\/\/|[a-z][\w+.-]+:\/\/)/i.test(path)) return OUTSIDE;
  const windows = /^[a-z]:[\\/]/i.test(workspaceDir);
  const paths = windows ? win32 : posix;
  if (!windows && /^[a-z]:/i.test(path)) return OUTSIDE;
  const relative = paths.isAbsolute(path)
    ? paths.isAbsolute(workspaceDir)
      ? paths.relative(workspaceDir, path)
      : OUTSIDE
    : paths.normalize(path);
  const name = relative.replaceAll('\\', '/');
  return !name || name === '.' || /^\.\.(?:\/|$)/.test(name) || paths.isAbsolute(name)
    ? OUTSIDE
    : name;
}

// 直接写敏感文件时，命令可能在重定向符之前或 here-doc 中携带未标注名称的密钥。
function hideCommand(input: string): boolean {
  if (PRIVATE_KEY.test(input) || SPLIT_CREDENTIAL.test(input)) return true;
  for (const [, path] of input.matchAll(/(?:>{1,2}|\btee(?:\s+-a)?)\s*["']?([^\s"';&|<>]+)/g)) {
    if (SENSITIVE_PATH.test(path.replaceAll('\\', '/'))) return true;
  }
  return false;
}

// 文件移动时同时检查原路径和新路径，避免凭据文件改名后泄露内容。
function cleanFile(
  file: ActivityFile,
  root: string,
  redact: Redact,
  budget: number,
): ActivityFile | undefined {
  if (!file || typeof file.path !== 'string' || !file.path.trim()) return;
  const path = displayPath(file.path, root);
  const previous =
    file.previousPath === undefined
      ? undefined
      : typeof file.previousPath === 'string'
        ? displayPath(file.previousPath, root)
        : OUTSIDE;
  const result: ActivityFile = {
    path: clip(cleanText(path, root, redact), MAX_PATH),
    kind: KINDS.has(file.kind) ? file.kind : 'unknown',
  };
  if (previous) result.previousPath = clip(cleanText(previous, root, redact), MAX_PATH);
  if (file.truncated || path.length > MAX_PATH || (previous && previous.length > MAX_PATH)) {
    result.truncated = true;
  }

  const diff = typeof file.diff === 'string' ? file.diff : '';
  const confidential = [path, previous].some(
    (name) => name && (name === OUTSIDE || SENSITIVE_PATH.test(name)),
  );
  if (file.hidden || confidential || PRIVATE_KEY.test(diff) || SPLIT_CREDENTIAL.test(diff)) {
    result.hidden = true;
  } else if (diff && !budget) {
    result.truncated = true;
  } else if (diff) {
    const masked = cleanText(diff, root, redact);
    const content = clip(masked, Math.min(MAX_FILE, budget));
    if (content) result.diff = content;
    if (content.length < masked.length) result.truncated = true;
  }
  return result;
}

/**
 * 先过滤展示字段和敏感内容，再分配每条操作的字符预算。
 * @param details - 实时事件或历史快照中的单次操作。
 * @param workspaceDir - 该机器人对应的工作区根目录。
 * @param redact - 看板已有的凭据和身份标识脱敏器。
 * @returns 可直接持久化的命令、退出码和文件改动，不包含工具原始输出。
 */
export function cleanDetails(
  details: ActivityDetails,
  workspaceDir: string,
  redact: Redact,
): ActivityDetails {
  const result: ActivityDetails = {};
  if (!details || typeof details !== 'object') return result;
  const root = typeof workspaceDir === 'string' ? workspaceDir : '';
  if (typeof details.command === 'string' && details.command.trim()) {
    result.command = hideCommand(details.command)
      ? '[敏感命令已隐藏]'
      : clip(cleanText(details.command, root, redact), MAX_COMMAND);
  }
  if (Number.isSafeInteger(details.exitCode)) result.exitCode = details.exitCode;
  if (details.outcome && OUTCOMES.has(details.outcome)) result.outcome = details.outcome;
  if (!Array.isArray(details.files)) return result;
  const files: ActivityFile[] = [];
  let remaining = MAX_STEP;
  for (const file of details.files.slice(0, MAX_FILES)) {
    const clean = cleanFile(file, root, redact, remaining);
    if (!clean) continue;
    remaining -= clean.diff?.length ?? 0;
    files.push(clean);
  }
  if (files.length) {
    if (details.files.length > MAX_FILES) files[files.length - 1].truncated = true;
    result.files = files;
  }
  return result;
}
