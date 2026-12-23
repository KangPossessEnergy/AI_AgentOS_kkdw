/**
 * Bot 配置专用接口。默认只更新当前仓库，其他文件必须来自本机系统选择器。
 * @author Codex
 * @date 2026-12-23
 */
import { z } from 'zod';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { repositoryConfigSchema } from '../src/utils/bot-config';
import { readBotDocument, updateBotDocument, type BotDocument } from './bot-config-store';

export const BOT_CONFIG_PATH = '/api/dashboard/bot-config';
const SAVE = '/api/bot-config/save';
const OPEN_FILE = '/api/bot-config/open-file';
const SAVE_FILE = '/api/bot-config/save-file';
export const CONFIG_ACTIONS = new Set([SAVE, OPEN_FILE, SAVE_FILE]);

const MAX_BODY_BYTES = 1024 * 1024;
const MAX_SELECTIONS = 32;

// 接口不接收文件路径和整份配置，只允许修改现有成员的指定字段。
const SETTINGS = z.strictObject({
  id: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,31}$/),
  workspace: z
    .string()
    .trim()
    .min(1)
    .regex(/^[^\0\r\n]+$/)
    .optional(),
  defaultCli: z.enum(['codex', 'claude']).optional(),
});
const SELECTED_SETTINGS = SETTINGS.extend({
  role: z.string().regex(/\S/).optional(),
  systemPrompt: z.string().optional(),
});

// 空更新不参与保存，防止把只有标识的请求视为成功。
const hasChanges = (row: { id: string }): boolean => Object.keys(row).length > 1;

const REPOSITORY_UPDATE = z.strictObject({
  version: repositoryConfigSchema.shape.version,
  changes: z.array(SETTINGS.refine(hasChanges)).min(1),
});
const SELECTED_UPDATE = REPOSITORY_UPDATE.extend({
  token: z.uuid(),
  changes: z.array(SELECTED_SETTINGS.refine(hasChanges)).min(1),
});

// 角色描述可能包含内部信息，摘要仅展示可识别的简短职称。
export const agentTitle = (role: string, id: string): string => {
  const title = role
    .split(/[，,。\n]/, 1)[0]
    .trim()
    .replace(/^你是/, '');
  return /^(?:(?:CEO|CTO|AI|UI|QA) *)?\p{Script=Han}{2,16}$/u.test(title) ? title : id;
};

// 读取和保存返回同一份摘要，后续保存直接使用新版本。
const sendRepository = (res: ServerResponse, document: BotDocument): void => {
  const bots = document.bots.map(({ id, role, defaultCli, enabled, workspace }) => ({
    id,
    role: agentTitle(role, id),
    defaultCli,
    enabled,
    workspace,
  }));
  res.end(JSON.stringify({ version: document.version, bots }));
};

// 选择器确认的文件允许编辑完整角色和提示词，凭据及未知字段留在文件中。
const sendSelected = (res: ServerResponse, path: string, token: string, document: BotDocument): void => {
  const { version, bots } = document;
  res.end(JSON.stringify({ selected: { name: basename(path), token, version, bots } }));
};

// 文件访问异常可能带有原始路径，响应只使用固定的错误提示。
const fail = (res: ServerResponse, status: number, error: string): void => {
  res.statusCode = status;
  res.end(JSON.stringify({ error }));
};

// 请求体没有预先解析，逐块检查长度，超过限制立即停止收集。
const readBody = async (req: IncomingMessage): Promise<unknown> => {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > MAX_BODY_BYTES) throw Object.assign(new Error(), { code: 'E2BIG' });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
  } catch {
    return null;
  }
};

// 服务器按随机标识查找用户确认的路径，浏览器不能指定写入位置。
type PickFile = (signal: AbortSignal) => Promise<string | null>;

// 入口中间件已验证来源、请求方法和响应头。
type ConfigHandler = (path: string, req: IncomingMessage, res: ServerResponse) => Promise<void>;

/**
 * 每个看板实例只记住最近选择的文件路径，重启后旧标识失效。
 * @param root - 本机服务确定的仓库根目录。
 * @param pickFile - 浏览器无法取得可写句柄时使用的系统选择器。
 * @returns 当前看板实例的配置读取和保存操作。
 */
export const createBotConfigHandler = (root: URL, pickFile: PickFile): ConfigHandler => {
  const repository = fileURLToPath(new URL('config/bots.json', root));
  const selections = new Map<string, string>();
  let picking = false;

  // 关闭页面后取消选择，选错文件或取消时不创建授权记录。
  const open = async (res: ServerResponse): Promise<void> => {
    if (picking) return fail(res, 409, '请先完成已打开的文件选择');
    picking = true;
    const controller = new AbortController();
    const abort = (): void => controller.abort();
    res.once('close', abort);
    try {
      const path = await pickFile(controller.signal);
      if (controller.signal.aborted) return;
      if (!path) {
        res.end(JSON.stringify({ selected: null }));
        return;
      }
      const document = await readBotDocument(path);
      const token = randomUUID();
      if (selections.size >= MAX_SELECTIONS) selections.delete(selections.keys().next().value!);
      selections.set(token, path);
      sendSelected(res, path, token, document);
    } finally {
      picking = false;
      res.off('close', abort);
    }
  };

  return async (path, req, res) => {
    if (req.url?.includes('?')) return fail(res, 400, 'Bot 配置不接受查询参数');
    try {
      if (path === BOT_CONFIG_PATH) return sendRepository(res, await readBotDocument(repository));
      const body = await readBody(req);
      if (path === OPEN_FILE && z.strictObject({}).safeParse(body).success) return await open(res);
      if (path === SAVE) {
        const { version, changes } = REPOSITORY_UPDATE.parse(body);
        return sendRepository(res, await updateBotDocument(repository, version, changes));
      }
      if (path !== SAVE_FILE) return fail(res, 400, '文件选择不接受参数');
      const { token, version, changes } = SELECTED_UPDATE.parse(body);
      const target = selections.get(token);
      if (!target) return fail(res, 403, '文件授权已失效，请重新选择');
      sendSelected(res, target, token, await updateBotDocument(target, version, changes));
    } catch (error) {
      if (res.destroyed) return;
      const { code, killed } = error as NodeJS.ErrnoException & { killed?: boolean };
      if (path === BOT_CONFIG_PATH) {
        if (code === 'ENOENT') return fail(res, 404, '当前仓库没有 Bot 配置文件');
        return fail(res, 500, '无法读取 Bot 配置，请检查文件格式');
      }
      if (code === 'ESTALE') return fail(res, 409, '配置已被修改，请重新读取');
      if (code === 'E2BIG') return fail(res, 413, '配置改动过大');
      if (code === 'EINVAL' || error instanceof z.ZodError) return fail(res, 400, 'Bot 配置或改动无效');
      if (killed) return fail(res, 504, '文件选择超时');
      if (code === 'ENOENT') return fail(res, 404, '文件或系统选择器不存在');
      return fail(res, 500, '无法读写配置文件，请检查文件权限');
    }
  };
};
