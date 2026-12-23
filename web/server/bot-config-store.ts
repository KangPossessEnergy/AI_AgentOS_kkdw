/**
 * 在看板服务内核对并更新用户选定的 Bot 配置文件。
 * @author Codex
 * @date 2026-12-23
 */
import { constants } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, dirname, extname, join } from 'node:path';
import { access, lstat, open, rename, rm } from 'node:fs/promises';

import { parseBots, serializeBots, type Bot, type BotChange } from '../src/utils/bot-config';

// 原文只留在服务端，版本覆盖整份文件，包括未在表单中展示的配置。
export interface BotDocument {
  text: string;
  version: string;
  bots: Bot[];
}

const FIELDS = new Set(['id', 'workspace', 'defaultCli', 'role', 'systemPrompt']);

/** 由接口按错误码生成提示，避免在响应中暴露文件路径和配置原文。 */
const failure = (code: 'EINVAL' | 'ESTALE' | 'EACCES'): NodeJS.ErrnoException =>
  Object.assign(new Error('无法读写 Bot 配置'), { code });

/** 将解码、解析和编辑异常统一标记为配置无效，文件系统异常保留原始错误码。 */
const validate = <T>(operation: () => T): T => {
  try {
    return operation();
  } catch {
    throw failure('EINVAL');
  }
};

/** 按 UTF-8 原文计算版本，任何未在表单中显示的改动也会引发冲突。 */
const versionOf = (text: string): string => createHash('sha256').update(text).digest('hex');

/**
 * 只读取普通 JSON 文件，拒绝链接到其他位置的配置目录和文件。
 * @param path - 服务端确定的仓库路径或系统选择器返回的文件路径。
 * @returns 文件原文、版本及写回时需要保留的权限。
 */
const readSource = async (path: string): Promise<{ text: string; version: string; mode: number }> => {
  if (extname(path).toLowerCase() !== '.json' || !(await lstat(dirname(path))).isDirectory()) {
    throw failure('EINVAL');
  }
  const original = await lstat(path);
  if (!original.isFile()) throw failure('EINVAL');
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    // 检查到打开之间发生了文件替换时，不继续读取新目标。
    const current = await file.stat();
    if (!current.isFile() || current.dev !== original.dev || current.ino !== original.ino) {
      throw failure('ESTALE');
    }
    const bytes = await file.readFile();
    // 保留 BOM 交给 JSON 校验，拒绝自动替换损坏的字节后再写回。
    const text = validate(() => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes));
    return { text, version: versionOf(text), mode: current.mode & 0o777 };
  } finally {
    await file.close();
  }
};

/**
 * 读取配置原文和可编辑成员，不解析凭据和工作区指向的目录。
 * @param path - 服务端确认的配置文件路径。
 * @returns 校验后的配置快照。
 */
export const readBotDocument = async (path: string): Promise<BotDocument> => {
  const { text, version } = await readSource(path);
  return { text, version, bots: validate(() => parseBots(text)) };
};

/** 按原文件顺序合并指定成员的字段，同一个成员只允许出现一次。 */
const applyChanges = (text: string, changes: BotChange[]): BotDocument => {
  const bots = parseBots(text);
  const rows = new Map(bots.map((bot) => [bot.id, { ...bot }]));
  const seen = new Set<string>();
  for (const change of changes) {
    const row = rows.get(change.id);
    if (!row || seen.has(change.id)) throw failure('EINVAL');
    for (const [key, value] of Object.entries(change)) {
      if (!FIELDS.has(key) || typeof value !== 'string') throw failure('EINVAL');
      if (key === 'workspace' && (!value.trim() || value.includes('\0'))) throw failure('EINVAL');
    }
    seen.add(change.id);
    Object.assign(row, change);
  }
  const next = serializeBots({ text, bots }, [...rows.values()]);
  return { text: next, version: versionOf(next), bots: parseBots(next) };
};

/**
 * 独占同目录的暂存文件，让多个看板进程同时保存时只有一个能提交当前版本。
 * @param path - 要替换的原配置文件。
 * @param version - 用户开始编辑时读取的版本。
 * @param changes - 按 Bot 标识提交的局部修改。
 * @returns 写入成功后的新版本与成员列表。
 * @throws 配置已变动或有并发写入时返回 ESTALE，文件或字段无效时返回 EINVAL。
 */
export const updateBotDocument = async (
  path: string,
  version: string,
  changes: BotChange[],
): Promise<BotDocument> => {
  const original = await readSource(path);
  if (original.version !== version) throw failure('ESTALE');
  const next = validate(() => applyChanges(original.text, changes));
  if (next.version === version) return next;

  // 目录有写权限时也不能通过重命名绕过原文件的只读设置。
  if (!(original.mode & 0o222)) throw failure('EACCES');
  await access(path, constants.W_OK);
  const temporary = join(dirname(path), `.${basename(path)}.tmp`);
  const output = await open(temporary, 'wx', 0o600).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'EEXIST') throw failure('ESTALE');
    throw error;
  });
  try {
    try {
      await output.writeFile(next.text);
      await output.chmod(original.mode);
      await output.sync();
    } finally {
      await output.close();
    }
    // 暂存期间其他编辑器可能保存了内容，或收紧了文件权限。
    const current = await readSource(path);
    if (current.version !== version || current.mode !== original.mode) throw failure('ESTALE');
    await rename(temporary, path);
    return next;
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
};
