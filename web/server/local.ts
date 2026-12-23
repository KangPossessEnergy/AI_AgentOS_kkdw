/**
 * 从 Agent OS 文件读取看板摘要，并限制本地接口的来源和请求方法。
 * @author Codex
 * @date 2026-12-21
 */
import { z } from 'zod';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { createActivityReader } from './activity';
import { createActivityStream } from './activity-stream';
import type { DashboardData } from '../src/types/Dashboard';
import { createWorkspaceDialog, pickBotConfigFile } from './workspace-directory';
import { agentTitle, BOT_CONFIG_PATH, CONFIG_ACTIONS, createBotConfigHandler } from './bot-config';

// Umi 和预览脚本从 web 目录启动。保留目录分隔符，让相对文件名从仓库根目录解析。
const ROOT_URL = pathToFileURL(resolve('..') + sep);
const LOCAL_API_PATH = '/api/dashboard/local';
const ACTIVITY_PATH = '/api/dashboard/developer1';
const STREAM_PATH = `${ACTIVITY_PATH}/stream`;
const WORKSPACE_PATH = '/api/dashboard/workspace-directory';
const DATA_PATHS = new Set([LOCAL_API_PATH, BOT_CONFIG_PATH, ACTIVITY_PATH, STREAM_PATH, WORKSPACE_PATH]);
const LOOPBACK_ADDRESSES = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];
const AGENT_ID = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,31}$/);
const RECORD_ID = z.string().regex(/^[\w-]{1,64}$/);
const TIMESTAMP = z.iso.datetime({ offset: true });

/**
 * 提示词可能包含工作目录、凭据等信息，仅在服务端用它判断任务类别。
 *
 * @param prompt - 计划文件中的原始提示词。
 * @param taskId - 已校验的任务标识。
 * @returns 可展示的类别名，未识别时使用标识末四位区分任务。
 */
const taskName = (prompt: string, taskId: string): string => {
  if (/日志|log[- ]?patrol/i.test(prompt))
    return /推送|告警/.test(prompt) ? '日志巡检与告警' : '服务端日志巡检';
  if (/用户列表/.test(prompt)) return '检查用户列表';
  if (/日报/.test(prompt)) return '生成日报';
  if (/周报/.test(prompt)) return '生成周报';
  return `定时任务 · ${taskId.slice(-4)}`;
};

// 看板摘要只展示已启用的智能体。
const AGENTS_SCHEMA = z
  .object({
    bots: z.array(
      z.object({
        id: AGENT_ID,
        role: z.string(),
        defaultCli: z.enum(['codex', 'claude']),
        enabled: z.boolean().default(true),
      }),
    ),
  })
  .transform(({ bots }) =>
    bots
      .filter((bot) => bot.enabled)
      .map((bot) => ({
        id: bot.id,
        name: agentTitle(bot.role, bot.id),
        engine: bot.defaultCli === 'codex' ? 'Codex' : 'Claude',
      })),
  );

// 规则只用于展示，不在看板中触发调度。超出展示字符范围的表达式仅显示 Cron。
const RULE_SCHEMA = z
  .discriminatedUnion('kind', [
    z.object({ kind: z.literal('once'), runAt: TIMESTAMP }),
    z.object({ kind: z.literal('interval'), everyMs: z.number().positive() }),
    z.object({ kind: z.literal('cron'), expression: z.string() }),
  ])
  .transform((rule) => {
    if (rule.kind === 'once') return '单次执行';
    if (rule.kind === 'interval') return `每 ${Math.round(rule.everyMs / 60000)} 分钟`;
    return /^[\d */?,#-]{1,100}$/.test(rule.expression) ? `Cron · ${rule.expression}` : 'Cron';
  });

// 先用 Zod 去掉未声明的聊天和创建人字段，再从剩余字段中移除原始提示词。
const SCHEDULES_SCHEMA = z.array(
  z
    .object({
      id: RECORD_ID,
      targetBotId: AGENT_ID,
      prompt: z.string(),
      rule: RULE_SCHEMA,
      status: z.enum(['active', 'paused', 'completed']),
      nextRunAt: TIMESTAMP.optional(),
    })
    .transform(({ targetBotId, prompt, ...task }) => ({
      ...task,
      agentId: targetBotId,
      name: taskName(prompt, task.id),
    })),
);

// 运行明细只需要计划关联、时间和状态，不返回原始错误及执行上下文。
const RUNS_SCHEMA = z.array(
  z.object({
    id: RECORD_ID,
    scheduleId: RECORD_ID,
    startedAt: TIMESTAMP,
    completedAt: TIMESTAMP.optional(),
    status: z.enum(['running', 'succeeded', 'failed', 'skipped']),
  }),
);

/**
 * 区分文件缺失与读取失败，避免将配置损坏误判为尚未配置。
 *
 * @param file - 服务端指定的本地文件地址。
 * @returns 未校验的 JSON 内容，路径不存在时返回 undefined。
 * @throws 文件不可读或 JSON 解析失败时保留原始异常，交给接口统一处理。
 */
const readJson = async (file: URL): Promise<unknown> => {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
};

/**
 * 每次请求重新读取智能体、计划和运行记录。仅在正式配置文件缺失时使用示例配置。
 *
 * @param root - 以斜杠结尾的根目录地址，测试可传入临时目录。
 * @returns 经字段校验与筛选的看板快照。未生成的计划或记录文件对应空列表。
 * @throws 文件读取、解析或字段校验失败时拒绝返回本次快照。
 */
export const loadLocalData = async (root: URL): Promise<DashboardData> => {
  const [config, tasks, records] = await Promise.all([
    readJson(new URL('config/bots.json', root)),
    readJson(new URL('data/schedules.json', root)),
    readJson(new URL('data/schedule-runs.json', root)),
  ]);
  const settings = config === undefined ? await readJson(new URL('config/bots.example.json', root)) : config;
  return {
    agents: settings === undefined ? [] : AGENTS_SCHEMA.parse(settings),
    schedules: tasks === undefined ? [] : SCHEDULES_SCHEMA.parse(tasks),
    runs: records === undefined ? [] : RUNS_SCHEMA.parse(records),
  };
};

/**
 * 校验本机连接。Umi 开发服务可能监听多个网卡，不使用代理转发的地址判断来源。
 *
 * @param req - 包含套接字信息和原始 Host 的请求。
 * @returns 来源和主机名均为本机且已知的监听端口与 Host 相符时返回 true。
 */
const isLocalConnection = (req: IncomingMessage): boolean => {
  const { host } = req.headers;
  if (!LOOPBACK_ADDRESSES.includes(req.socket.remoteAddress ?? '')) return false;
  const match = host?.match(/^(?:localhost|127\.0\.0\.1|\[::1\])(?::(\d{1,5}))?$/);
  if (!match) return false;
  const port = match[1] ? Number(match[1]) : 'encrypted' in req.socket ? 443 : 80;
  return req.socket.localPort === undefined || req.socket.localPort === port;
};

/**
 * 读取本地数据时，在连接检查之外再核对浏览器提供的来源信息。
 *
 * @param req - 访问看板数据接口的请求。
 * @returns 连接来自本机，且已提供的 Origin 和 Sec-Fetch-Site 都通过同源检查时返回 true。
 */
export const isLocalRequest = (req: IncomingMessage): boolean => {
  const { host, origin, 'sec-fetch-site': site } = req.headers;
  if (!isLocalConnection(req)) return false;
  const protocol = 'encrypted' in req.socket ? 'https' : 'http';
  if (origin !== undefined && origin !== `${protocol}://${host}`) return false;
  return site === undefined || site === 'same-origin';
};

// 所有数据响应共用访问限制，尤其要在 SSE 发送响应头前完成校验。
const allowRequest = (
  req: IncomingMessage,
  res: ServerResponse,
  isData: boolean,
  action: boolean,
): boolean => {
  res.removeHeader('Access-Control-Allow-Origin');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!isData || !isLocalRequest(req)) {
    res.statusCode = 403;
    res.end(JSON.stringify({ error: '仅允许本机同源访问' }));
    return false;
  }
  const method = action ? 'POST' : 'GET';
  if (req.method !== method) {
    res.statusCode = 405;
    res.setHeader('Allow', method);
    res.end(JSON.stringify({ error: action ? '仅支持 POST' : '仅支持读取' }));
    return false;
  }
  // 写入和系统文件选择额外要求明确的同源 Origin 与自定义请求头，拒绝普通表单和跨站请求。
  if (action && (!req.headers.origin || req.headers['x-agent-os-config'] !== 'bot')) {
    res.statusCode = 403;
    res.end(JSON.stringify({ error: '请从本机 Bot 配置页操作' }));
    return false;
  }
  if (action && req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    res.statusCode = 415;
    res.end(JSON.stringify({ error: '请提交 JSON 格式的配置改动' }));
    return false;
  }
  return true;
};

// Umi 和构建预览使用同一份请求处理逻辑。
type LocalAccess = (req: IncomingMessage, res: ServerResponse, next: () => void) => Promise<void>;

/**
 * 共享实时订阅与文件选择器。看板数据只接受 GET，配置操作单独检查同源 POST。
 * @param root - 服务端指定的仓库根目录，离线测试传入临时目录。
 * @param selectWorkspace - 每个服务实例共用一个目录选择器，测试时注入模拟实现。
 * @param selectFile - 系统 JSON 文件选择器，测试时传入临时文件。
 * @returns 本机访问中间件，未匹配的页面和资源交给下一个中间件。
 */
export const createLocalAccess = (
  root: URL,
  selectWorkspace = createWorkspaceDialog(),
  selectFile = pickBotConfigFile,
): LocalAccess => {
  const botConfig = createBotConfigHandler(root, selectFile);
  const readActivity = createActivityReader(root);
  const subscribe = createActivityStream(readActivity);

  return async (req, res, next) => {
    const path = req.url?.split('?', 1)[0] ?? '';
    const action = CONFIG_ACTIONS.has(path);
    const isData = DATA_PATHS.has(path) || action;
    if (!isData && isLocalConnection(req)) return next();
    if (!allowRequest(req, res, isData, action)) return;
    if (path === STREAM_PATH) return subscribe(res);
    if (path === BOT_CONFIG_PATH || action) return botConfig(path, req, res);
    if (path === WORKSPACE_PATH) return selectWorkspace(req, res);
    try {
      const data = path === ACTIVITY_PATH ? await readActivity() : await loadLocalData(root);
      res.end(JSON.stringify(data));
    } catch {
      // 读取异常可能包含绝对路径和不合法的原始字段，不将异常原文发给浏览器。
      res.statusCode = 500;
      res.end(JSON.stringify({ error: '无法读取本地配置或运行记录，请检查文件格式' }));
    }
  };
};

export const localAccess = createLocalAccess(ROOT_URL);
