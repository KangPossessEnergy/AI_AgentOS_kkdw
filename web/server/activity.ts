/**
 * 读取单任务开发者的展示快照，只把约定的消息、步骤和回复交给本机看板。
 * @author Codex
 * @date 2026-12-21
 */
import { z } from 'zod';
import { readFile, stat } from 'node:fs/promises';

import type { ActivitySnapshot } from '../src/types/Activity';

const STALE_MS = 45_000;
const TIMESTAMP = z.iso.datetime({ precision: 3 });
const EMPTY: ActivitySnapshot = {
  version: 1,
  connection: 'offline',
  updatedAt: new Date(0).toISOString(),
  runs: [],
};

// 只读取机器人已脱敏的展示字段。任何路径均是标签，服务端不根据它读取文件。
const FILE_CHANGE = z
  .object({
    path: z.string().min(1).max(512),
    kind: z.enum(['add', 'update', 'delete', 'move', 'unknown']),
    previousPath: z.string().max(512).optional(),
    diff: z.string().max(32_000).optional(),
    truncated: z.boolean().optional(),
    hidden: z.boolean().optional(),
  })
  .transform((file) => (file.hidden ? { path: file.path, kind: file.kind, hidden: true as const } : file));

const STEP_BASE = z.object({
  at: TIMESTAMP,
  kind: z.enum([
    'received',
    'started',
    'tool_start',
    'tool_end',
    'progress',
    'generated',
    'delivered',
    'error',
    'notice',
  ]),
  text: z.string().max(600),
});

// 其它事件即便被意外写入命令或补丁，也不能把它们发送到浏览器。
const STEP = STEP_BASE.extend({
  command: z.string().max(8_000).optional(),
  exitCode: z.number().int().optional(),
  files: z.array(FILE_CHANGE).max(40).optional(),
  outcome: z.enum(['running', 'succeeded', 'failed', 'unknown']).optional(),
}).transform((step) =>
  step.kind === 'tool_start' || step.kind === 'tool_end'
    ? step
    : { at: step.at, kind: step.kind, text: step.text },
);

const RUN = z.object({
  id: z.uuid(),
  receivedAt: TIMESTAMP,
  finishedAt: TIMESTAMP.optional(),
  message: z.string().max(32_000),
  reply: z.string().max(32_000).optional(),
  toolCount: z.number().int().nonnegative().optional(),
  cardDurationMs: z.number().int().nonnegative().optional(),
  totalTokens: z.number().int().nonnegative().optional(),
  status: z.enum([
    'received',
    'running',
    'replying',
    'waiting',
    'succeeded',
    'failed',
    'cancelled',
    'interrupted',
    'handled',
  ]),
  delivery: z.enum(['pending', 'sent', 'failed', 'unknown']),
  source: z.enum(['live', 'history']),
  steps: z.array(STEP).max(120),
});

const SNAPSHOT: z.ZodType<ActivitySnapshot> = z.object({
  version: z.literal(1),
  connection: z.enum(['connecting', 'online', 'reconnecting', 'offline']),
  updatedAt: TIMESTAMP,
  runs: z.array(RUN).max(100),
});

// 同一次文件写入的内容只解析一次。文件替换和心跳过期都需要重新计算页面状态。
interface CachedActivity {
  stamp: string;
  snapshot: ActivitySnapshot;
}

/**
 * 为开发或预览服务创建只读数据源。文件位置只由服务端决定，不接受 URL 参数。
 * @param root - 当前仓库的根目录，离线测试使用独立的临时目录。
 * @returns 获取最近一次活动快照的方法。文件尚未生成时返回空列表。
 */
export const createActivityReader = (root: URL): (() => Promise<ActivitySnapshot>) => {
  const file = new URL('data/single/developer1/activity.json', root);
  let cached: CachedActivity | undefined;

  // 机器人空闲时仅更新文件修改时间。心跳过期后保留历史内容，只把连接标为离线。
  return async (): Promise<ActivitySnapshot> => {
    try {
      const { ino, mtimeMs, size } = await stat(file);
      const expired = Date.now() - mtimeMs > STALE_MS;
      const stamp = [ino, mtimeMs, size, expired].join('/');
      if (cached?.stamp === stamp) return cached.snapshot;
      const snapshot = SNAPSHOT.parse(JSON.parse(await readFile(file, 'utf8')));
      if (expired) snapshot.connection = 'offline';
      cached = { stamp, snapshot };
      return snapshot;
    } catch (error) {
      cached = undefined;
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return EMPTY;
      throw error;
    }
  };
};
