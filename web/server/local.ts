import { z } from 'zod';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';

const agentId = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,31}$/);
const id = z.string().regex(/^[\w-]{1,64}$/);
const timestamp = z.iso.datetime({ offset: true });

// 仅返回识别出的任务类别，不把可能包含工作目录或凭据的提示词发给浏览器。
const taskName = (prompt: string, taskId: string): string => {
  if (/日志|log[- ]?patrol/i.test(prompt)) return /推送|告警/.test(prompt) ? '日志巡检与告警' : '服务端日志巡检';
  if (/用户列表/.test(prompt)) return '检查用户列表';
  if (/日报/.test(prompt)) return '生成日报';
  if (/周报/.test(prompt)) return '生成周报';
  return `定时任务 · ${taskId.slice(-4)}`;
};

const bots = z.object({
  bots: z.array(z.object({
    id: agentId,
    role: z.string(),
    defaultCli: z.enum(['codex', 'claude']),
    enabled: z.boolean().default(true),
  })),
}).transform(({ bots }) => bots.filter(bot => bot.enabled).map(bot => {
  const title = bot.role.split(/[，,。\n]/, 1)[0].trim().replace(/^你是/, '');
  return {
    id: bot.id,
    name: /^(?:(?:CEO|CTO|AI|UI|QA) *)?\p{Script=Han}{2,16}$/u.test(title) ? title : bot.id,
    engine: bot.defaultCli === 'codex' ? 'Codex' : 'Claude',
  };
}));

const scheduleRule = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('once'), runAt: timestamp }),
  z.object({ kind: z.literal('interval'), everyMs: z.number().positive() }),
  z.object({ kind: z.literal('cron'), expression: z.string() }),
]).transform(rule => {
  if (rule.kind === 'once') return '单次执行';
  if (rule.kind === 'interval') return `每 ${Math.round(rule.everyMs / 60000)} 分钟`;
  return /^[\d */?,#-]{1,100}$/.test(rule.expression) ? `Cron · ${rule.expression}` : 'Cron';
});

const schedules = z.array(z.object({
  id,
  targetBotId: agentId,
  prompt: z.string(),
  rule: scheduleRule,
  status: z.enum(['active', 'paused', 'completed']),
  nextRunAt: timestamp.optional(),
}).transform(({ targetBotId, prompt, ...task }) => ({
  ...task,
  agentId: targetBotId,
  name: taskName(prompt, task.id),
})));

const runs = z.array(z.object({
  id,
  scheduleId: id,
  startedAt: timestamp,
  completedAt: timestamp.optional(),
  status: z.enum(['running', 'succeeded', 'failed', 'skipped']),
}));

const readJson = async (file: URL): Promise<unknown> => {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
};

type LocalData = {
  agents: z.infer<typeof bots>;
  schedules: z.infer<typeof schedules>;
  runs: z.infer<typeof runs>;
};

export const loadLocalData = async (root: URL): Promise<LocalData> => {
  const [config, tasks, records] = await Promise.all([
    readJson(new URL('config/bots.json', root)),
    readJson(new URL('data/schedules.json', root)),
    readJson(new URL('data/schedule-runs.json', root)),
  ]);
  const settings = config === undefined ? await readJson(new URL('config/bots.example.json', root)) : config;
  return {
    agents: settings === undefined ? [] : bots.parse(settings),
    schedules: tasks === undefined ? [] : schedules.parse(tasks),
    runs: records === undefined ? [] : runs.parse(records),
  };
};

// Umi 开发服务可能监听多个网卡，不信任代理转发的地址或主机名。
const isLocalConnection = (req: IncomingMessage): boolean => {
  const { host } = req.headers;
  if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) return false;
  const match = host?.match(/^(?:localhost|127\.0\.0\.1|\[::1\])(?::(\d{1,5}))?$/);
  if (!match) return false;
  const port = match[1] ? Number(match[1]) : 'encrypted' in req.socket ? 443 : 80;
  return req.socket.localPort === undefined || req.socket.localPort === port;
};

export const isLocalRequest = (req: IncomingMessage): boolean => {
  const { host, origin, 'sec-fetch-site': site } = req.headers;
  if (!isLocalConnection(req)) return false;
  const protocol = 'encrypted' in req.socket ? 'https' : 'http';
  if (origin !== undefined && origin !== `${protocol}://${host}`) return false;
  return site === undefined || site === 'same-origin';
};

// Umi 和预览脚本均从 web 启动，构建产物不包含本地数据。
const root = pathToFileURL(resolve('..') + sep);

export const localAccess = async (req: IncomingMessage, res: ServerResponse, next: () => void): Promise<void> => {
  const isData = req.url?.split('?', 1)[0] === '/api/dashboard/local';
  if (!isData && isLocalConnection(req)) return next();

  res.removeHeader('Access-Control-Allow-Origin');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!isData || !isLocalRequest(req)) {
    res.statusCode = 403;
    res.end(JSON.stringify({ error: '仅允许本机同源访问' }));
    return;
  }
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET');
    res.end(JSON.stringify({ error: '仅支持读取' }));
    return;
  }
  try {
    res.end(JSON.stringify(await loadLocalData(root)));
  } catch {
    res.statusCode = 500;
    res.end(JSON.stringify({ error: '无法读取本地配置或运行记录，请检查文件格式' }));
  }
};
