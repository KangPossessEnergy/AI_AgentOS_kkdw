/**
 * 看板服务与浏览器共用的 Bot 配置校验，只提取表单字段。
 * @author Codex
 * @date 2026-12-23
 */
import { z } from 'zod';
import { applyEdits, findNodeAtLocation, parseTree, visit, type Edit } from 'jsonc-parser';

// 只把表单需要的字段交给组件，保留停用的成员，避免保存时错位。
const BOT = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,31}$/),
  enabled: z.boolean().optional(),
  workspace: z.string().optional(),
  defaultCli: z.enum(['codex', 'claude']),
  role: z.string().regex(/\S/),
  systemPrompt: z.string().optional(),
});

const CONFIG = z.object({ bots: z.array(BOT).min(1) });

/** 验证同源接口返回的文件版本和 Bot 信息，过滤接口契约以外的字段。 */
export const repositoryConfigSchema = z.object({
  version: z.string().regex(/^[a-f0-9]{64}$/),
  bots: z.array(BOT.omit({ systemPrompt: true })).min(1),
});

/** 文件中可展示的 Bot 信息，不含凭据、环境变量名和其他扩展字段。 */
export type Bot = z.infer<typeof BOT>;

// 仅在用户通过系统选择器确认文件后，允许回显完整角色与提示词。文件路径留在本机服务。
export const selectedConfigSchema = z.object({
  name: z.string().min(1),
  token: z.uuid(),
  version: repositoryConfigSchema.shape.version,
  bots: CONFIG.shape.bots,
});

/** 系统选择的配置及其临时文件标识。 */
export type SelectedConfig = z.infer<typeof selectedConfigSchema>;

// 仓库配置摘要不包含提示词和凭据。
export type RepositoryConfig = z.infer<typeof repositoryConfigSchema>;

/** 只允许页面展示已转换为中文的配置错误。 */
export class ConfigError extends Error {}

/** 重名字段在解析和局部替换时可能指向不同的值，打开文件时就阻止误改。 */
const checkUniqueKeys = (text: string): void => {
  const objects: Set<string>[] = [];
  visit(text, {
    onObjectBegin: () => {
      objects.push(new Set());
    },
    onObjectProperty: (key) => {
      const keys = objects.at(-1)!;
      if (keys.has(key)) throw new ConfigError('JSON 对象中存在重名字段，请检查配置文件。');
      keys.add(key);
    },
    onObjectEnd: () => {
      objects.pop();
    },
  });
};

/**
 * 读取 Bot 列表，避免将 JSON 报错中的文件片段展示到页面上。
 * @param text - 用户选中的本地配置原文。
 * @returns 与文件中顺序一致的 Bot 列表。
 * @throws 文件格式错误或 Bot 标识重复时返回可展示的错误提示。
 */
export const parseBots = (text: string): Bot[] => {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ConfigError('无法解析 JSON，请检查文件格式。');
  }
  const config = CONFIG.safeParse(data);
  if (!config.success) throw new ConfigError('无法识别 Bot 配置，请选择仓库中的 config/bots.json。');
  const { bots } = config.data;
  if (new Set(bots.map((bot) => bot.id)).size !== bots.length) {
    throw new ConfigError('Bot 标识重复，请检查配置文件。');
  }
  checkUniqueKeys(text);
  return bots;
};

/** 表单按文件顺序收集各个 Bot 的可编辑字段。 */
export type BotFields = Pick<Bot, 'workspace' | 'defaultCli' | 'role' | 'systemPrompt'>;

/** 每个 Bot 仅提交发生变化的字段，用文件中的稳定标识定位。 */
export type BotChange = Pick<Bot, 'id'> & Partial<BotFields>;

/**
 * 忽略路径两侧的空白，缺省工作区和未填写的提示词保持缺省。
 * @param bot - 打开文件或上次成功保存时的配置。
 * @param fields - 同一行的表单值。
 * @returns 需要写入原配置的字段。
 */
export const changedFields = (bot: Bot, fields: BotFields): Partial<BotFields> => {
  const changes: Partial<BotFields> = {};
  if ((bot.workspace ?? '').trim() !== (fields.workspace ?? '').trim()) {
    changes.workspace = fields.workspace?.trim() ?? '';
  }
  if (fields.defaultCli !== bot.defaultCli) changes.defaultCli = fields.defaultCli;
  if (fields.role !== bot.role) changes.role = fields.role;
  if ((fields.systemPrompt ?? '') !== (bot.systemPrompt ?? ''))
    changes.systemPrompt = fields.systemPrompt ?? '';
  return changes;
};

/**
 * 只替换改动过的值，避免重新序列化整份配置时改变未编辑的数组排版和长整数。
 * @param file - 打开文件或上一次写入时的原文及已校验的成员列表。
 * @param values - 顺序与配置一致的表单值。
 * @returns 准备写入的完整配置。
 */
export const serializeBots = (file: { text: string; bots: Bot[] }, values: BotFields[]): string => {
  const { text, bots } = file;
  const root = parseTree(text);
  if (!root || bots.length !== values.length) throw new ConfigError('配置已变化，请重新选择文件。');
  const edits: Edit[] = [];
  bots.forEach((bot, index) => {
    const node = findNodeAtLocation(root, ['bots', index]);
    const first = node?.children?.[0];
    const last = node?.children?.at(-1);
    if (!node || !first || !last) throw new ConfigError('无法定位 Bot，请检查文件格式。');
    const changes = changedFields(bot, values[index]);
    if (changes.workspace === '') throw new ConfigError('请输入工作区路径。');
    const additions: string[] = [];
    for (const [key, value] of Object.entries(changes)) {
      const current = findNodeAtLocation(node, [key]);
      const content = JSON.stringify(value);
      if (current) edits.push({ offset: current.offset, length: current.length, content });
      else additions.push(`"${key}": ${content}`);
    }
    if (additions.length) {
      // 新字段沿用第一个属性前的换行与缩进，不触发相邻数组的重新排版。
      const separator = ',' + text.slice(node.offset + 1, first.offset);
      edits.push({
        offset: last.offset + last.length,
        length: 0,
        content: separator + additions.join(separator),
      });
    }
  });
  return applyEdits(text, edits);
};
