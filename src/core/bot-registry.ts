import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import type { CliId } from '../cli/types.js';
import { resolveWorkspacePath } from './workspace.js';

const ProductDeliveryModeSchema = z.enum(['local', 'lark-doc']);

export type ProductDeliveryMode = z.infer<typeof ProductDeliveryModeSchema>;

export interface BotConfig {
  id: string;
  appId: string;
  appSecret: string;
  defaultCliId: CliId;
  role: string;
  skills: string[];
  systemPrompt: string;
  workspaceDir: string;
  collaborationMaxRounds: number;
}

export interface AgentOsConfig {
  teamLeaderId: string;
  defaultProductDeliveryMode: ProductDeliveryMode;
  bots: BotConfig[];
}

type Environment = Record<string, string | undefined>;

const BotSchema = z.object({
  id: z
    .string()
    .regex(
      /^[a-z0-9][a-z0-9_-]{0,31}$/,
      'bot id 只能使用小写字母、数字、连字符和下划线',
    ),
  appIdEnv: z.string().regex(/^[A-Z_][A-Z0-9_]*$/),
  appSecretEnv: z.string().regex(/^[A-Z_][A-Z0-9_]*$/),
  defaultCli: z.enum(['claude', 'codex']),
  role: z.string().trim().min(1),
  skills: z
    .array(z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/))
    .optional()
    .default([]),
  workspace: z.string().trim().min(1).optional(),
  systemPrompt: z.string().trim().optional().default(''),
  collaborationMaxRounds: z.number().int().min(1).max(32).optional().default(16),
  enabled: z.boolean().optional().default(true),
});

const BotConfigFileSchema = z.object({
  teamLeader: z
    .string()
    .regex(/^[a-z0-9][a-z0-9_-]{0,31}$/),
  defaultProductDeliveryMode: ProductDeliveryModeSchema.optional()
    .default('lark-doc'),
  bots: z.array(BotSchema).min(1),
});

// 团队和单机器人共用凭据、默认引擎及工作目录的解析规则。
function resolveBotConfig(
  bot: z.infer<typeof BotSchema>,
  env: Environment,
  baseDirectory: string,
): BotConfig {
  const appId = env[bot.appIdEnv]?.trim() ?? '';
  const appSecret = env[bot.appSecretEnv]?.trim() ?? '';
  if (!appId) {
    throw new Error(`bot ${bot.id} 缺少环境变量 ${bot.appIdEnv}`);
  }
  if (!appSecret) {
    throw new Error(`bot ${bot.id} 缺少环境变量 ${bot.appSecretEnv}`);
  }
  return {
    id: bot.id,
    appId,
    appSecret,
    defaultCliId: bot.defaultCli,
    role: bot.role,
    skills: [...new Set(bot.skills)],
    systemPrompt: bot.systemPrompt,
    collaborationMaxRounds: bot.collaborationMaxRounds,
    workspaceDir: resolveWorkspacePath(
      bot.workspace ?? env.CLI_WORKDIR ?? env.CLAUDE_WORKDIR ?? '.',
      baseDirectory,
    ),
  };
}

export function parseAgentOsConfig(
  input: unknown,
  env: Environment,
  baseDirectory = process.cwd(),
): AgentOsConfig {
  const parsed = BotConfigFileSchema.parse(input);
  const ids = new Set<string>();
  for (const bot of parsed.bots) {
    if (ids.has(bot.id)) throw new Error(`bot id 不能重复: ${bot.id}`);
    ids.add(bot.id);
  }

  const configs = parsed.bots
    .filter((bot) => bot.enabled)
    .map((bot) => resolveBotConfig(bot, env, baseDirectory));
  if (configs.length === 0) throw new Error('至少需要启用一个 bot');
  const enabledIds = new Set(configs.map((config) => config.id));
  if (!enabledIds.has(parsed.teamLeader)) {
    throw new Error(`teamLeader 指向未启用的 bot: ${parsed.teamLeader}`);
  }
  return {
    teamLeaderId: parsed.teamLeader,
    defaultProductDeliveryMode: parsed.defaultProductDeliveryMode,
    bots: configs,
  };
}

export function parseBotConfigs(
  input: unknown,
  env: Environment,
  baseDirectory = process.cwd(),
): BotConfig[] {
  return parseAgentOsConfig(input, env, baseDirectory).bots;
}

export async function loadAgentOsConfig(
  filePath: string,
  env: Environment = process.env,
  baseDirectory = process.cwd(),
): Promise<AgentOsConfig> {
  let content: string;
  try {
    content = await readFile(filePath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new Error(
        `找不到 bot 配置文件: ${filePath}。请复制 config/bots.example.json 后填写配置。`,
      );
    }
    throw error;
  }

  try {
    return parseAgentOsConfig(JSON.parse(content), env, baseDirectory);
  } catch (error) {
    throw new Error(`bot 配置文件格式错误: ${(error as Error).message}`);
  }
}

/** 单独检查或启动一个机器人时，仅要求该机器人的凭据，不激活其他成员。 */
export async function loadSingleBot(
  filePath: string,
  botId: string,
  env: Environment,
): Promise<BotConfig> {
  const parsed = BotConfigFileSchema.parse(
    JSON.parse(await readFile(filePath, 'utf8')),
  );
  const bots = parsed.bots.filter((bot) => bot.id === botId);
  if (bots.length !== 1 || !bots[0].enabled) {
    throw new Error(`机器人 ${botId} 未配置、已禁用或 ID 重复`);
  }
  return resolveBotConfig(bots[0], env, process.cwd());
}

export async function loadBotConfigs(
  filePath: string,
  env: Environment = process.env,
  baseDirectory = process.cwd(),
): Promise<BotConfig[]> {
  return (await loadAgentOsConfig(filePath, env, baseDirectory)).bots;
}

type PromptConfig = Pick<BotConfig, 'role' | 'skills' | 'systemPrompt'> & { id?: string };

// 仅在本机有校验脚本时提供入口，纯 dist 部署仍可直接使用项目的验证命令。
const checkScript = fileURLToPath(new URL('../../src/cli/verify-node.sh', import.meta.url));
const nodeCheck =
  process.platform !== 'win32' && existsSync(checkScript)
    ? "sh '" + checkScript.replaceAll("'", "'\\''") + "'"
    : '';

// 验收由工作区里的开发代理执行，团队和独立入口使用同一套验证策略。
export function developmentChecks(config: PromptConfig): string {
  if (
    config.id !== 'developer1' &&
    config.id !== 'developer' &&
    !config.skills.includes('implement-ticket')
  )
    return '';
  return [
    '开发时遵守项目门禁。合并独立的只读查询，复用本轮未变的结果。先核对受影响的断言、定位器和共享组件。失败时先局部复现并合并同因修复，仅构建输入与环境完全不变时复用本轮构建。',
    '同一套测试只运行一份，等待原进程返回，避免轮询日志。逐项保留原始退出码，禁止用 head、tail 的状态替代。交付前在最终版本完整执行要求的验证与评审，任何未通过项须如实报告。',
    nodeCheck
      ? `直接运行 Node 浏览器回归脚本时，用 ${nodeCheck} 脚本路径 [原参数] 防止重复启动。锁冲突表示未执行，等待原进程并核对版本后再决定是否重跑。`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildBotPrompt(
  config: PromptConfig,
  prompt: string,
  teamContext = '',
  defaultProductDeliveryMode: ProductDeliveryMode = 'lark-doc',
): string {
  const managesProductDocuments = config.skills.some((skill) =>
    ['to-spec', 'to-tickets', 'lark-doc'].includes(skill));
  const productDeliveryPolicy = managesProductDocuments
    ? [
        '产品方案交付规则（必须遵守）：',
        `- 当前默认交付方式：${defaultProductDeliveryMode}。`,
        '- 用户明确指定本地 Markdown 或飞书云文档时，以用户本次选择覆盖默认值。',
        '- 不要为了选择交付格式单独发起澄清。',
        '- 方案产物完成后必须实际调用 request_spec_approval，并提交最终采用的 deliveryMode 与对应产物字段。',
        '- 不能只在普通回复中罗列 deliveryMode、documentUrl、specPath 或 ticketsPath。工具调用成功后停止本轮。',
      ].join('\n')
    : '';
  const feishuOutputPolicy = [
    '飞书输出规则（必须遵守）：',
    '- 最终回复控制在 1200 个中文字符以内，先给结论，再给必要依据和下一步。',
    '- 不在回复中粘贴完整代码、长日志或整份产品文档，也不要输出 Markdown 表格。',
    '- 详细产物写入当前工作区文件。回复只提供简短摘要和文件路径。',
    '- 需要用户决策时，必须调用 request_clarification 工具；不要用大段文字列出问题。工具调用后停止继续推断，等待用户回答。',
  ].join('\n');
  const sections = [
    `你的角色：${config.role}`,
    config.systemPrompt.trim() === config.role.trim() ? '' : config.systemPrompt.trim(),
    teamContext.trim(),
    productDeliveryPolicy,
    config.skills.length > 0
      ? [
          '项目 Skill 加载规则（优先级不可颠倒）：',
          '- 对配置中声明的每个 Skill，先读取当前工作区 `.agents/skills/<skill>/SKILL.md`。',
          '- 上述路径不存在时，再读取当前工作区 `.claude/skills/<skill>/SKILL.md`。',
          '- 只有两个工作区路径都不存在时，才允许回退到用户级或全局同名 Skill；不得因全局 Skill 同名而跳过工作区版本。',
          `本次任务必须执行的项目 Skill：${config.skills.map((skill) => `$${skill}`).join('、')}`,
        ].join('\n')
      : '',
    developmentChecks(config),
    feishuOutputPolicy,
    `当前任务：${prompt}`,
  ];
  return sections.filter(Boolean).join('\n\n');
}
