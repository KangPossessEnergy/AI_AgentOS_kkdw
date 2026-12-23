/**
 * 只处理启动后明确 @ 指定机器人的用户消息，不加载团队调度和审批续跑。
 */
import { CodexAdapter } from '../cli/codex-adapter.js';
import { runCli } from '../cli/runner.js';
import type { CliPromptInput } from '../cli/types.js';
import type { ActivityTrace, BotActivity } from '../core/bot-activity.js';
import { developmentChecks, type BotConfig } from '../core/bot-registry.js';
import { parseCommand, parseCliRequest } from '../core/command-parser.js';
import type { Session, SessionManager } from '../core/session-manager.js';
import {
  answerContinuation,
  answerNeedsContinuation,
  buildTaskCard,
  splitLongText,
} from '../im/card.js';
import { FEISHU_TEXT_LIMIT, type Bot, type IncomingMessage } from '../im/lark.js';
import { resolveMentions } from '../im/message-parser.js';
import { markSessionIdle } from './session-view.js';

// 保留 Codex 的事件解析，不启用全权限参数，也不注入团队调度工具。
export class WorkspaceCodexAdapter extends CodexAdapter {
  private args(prompt: string, input: CliPromptInput, sessionId?: string): string[] {
    return [
      '-c',
      'sandbox_mode="workspace-write"',
      'exec',
      ...(sessionId ? ['resume'] : []),
      '--json',
      '--skip-git-repo-check',
      ...(sessionId ? [sessionId] : []),
      '--',
      input === 'stdin' ? '-' : prompt,
    ];
  }

  override buildArgs(prompt: string, input: CliPromptInput): string[] {
    return this.args(prompt, input);
  }

  override buildResumeArgs(prompt: string, sessionId: string, input: CliPromptInput): string[] {
    return this.args(prompt, input, sessionId);
  }
}

type Speaker = Pick<Bot, 'getIdentity' | 'reply' | 'replyCard' | 'updateCard'>;

interface SingleBotOptions {
  config: BotConfig;
  sessions: SessionManager;
  startedAt?: number;
  activity?: BotActivity;
  execute?: typeof runCli;
}

const adapter = new WorkspaceCodexAdapter();

/** 只接受明确提及当前机器人的新用户消息，不依赖显示名或正文中的 @ 字符。 */
function acceptMessage(msg: IncomingMessage, openId: string, startedAt: number): boolean {
  const created = Number(msg.createdAt);
  return (
    msg.senderType === 'user' &&
    !!msg.senderOpenId &&
    !!msg.messageId &&
    !!msg.chatId &&
    Number.isFinite(created) &&
    created >= startedAt &&
    (msg.messageType === 'text' || msg.messageType === 'post') &&
    msg.mentions.some((mention) => mention.openId === openId)
  );
}

interface Task {
  session: Session;
  question: string;
  msg: IncomingMessage;
  bot: Speaker;
  trace?: ActivityTrace;
}

async function runTask(
  { config, sessions, execute = runCli }: SingleBotOptions,
  task: Task,
): Promise<void> {
  const { session, question, msg, bot, trace } = task;
  const inThread = !!msg.threadId || !!msg.rootId;
  const reply = (text: string) => bot.reply(msg.messageId, text, inThread);
  const title = adapter.displayName;
  let cardId: string | undefined;
  let phase: 'card' | 'execution' | 'delivery' = 'card';
  try {
    // 配置改变后，已有话题也要切换目录并清除旧的 Codex 上下文。
    const current = await sessions.setWorkspaceDir(session.id, config.workspaceDir);
    cardId = await bot.replyCard(
      msg.messageId,
      buildTaskCard({
        title,
        status: 'running',
        detail: '正在理解任务',
      }),
      inThread,
    );
    if (!cardId) throw new Error('飞书未返回任务卡片标识');

    phase = 'execution';
    trace?.started();
    const promptPrefix =
      [
        config.role,
        config.systemPrompt.trim() === config.role.trim() ? '' : config.systemPrompt,
        developmentChecks(config),
        '请在当前工作区内处理任务，用中文简明答复。',
      ]
        .filter(Boolean)
        .join('\n\n') + '\n\n';
    const result = await execute({
      adapter,
      cwd: current.workspaceDir,
      sessionId: current.cliSessionId,
      prompt: promptPrefix + question,
      onEvent: trace?.onEvent,
    });
    phase = 'delivery';
    trace?.generated(result.answer);
    const codexSession = result.sessionId ?? current.cliSessionId;
    if (trace && codexSession) {
      void trace.completePatches(codexSession, promptPrefix, question).catch(() => {
        console.warn('[看板] 本轮未能补齐文件变更，保留实时事件');
      });
    }
    if (result.sessionId) await sessions.setCliSessionId(session.id, result.sessionId);
    const answer = result.answer;
    await bot.updateCard(
      cardId,
      buildTaskCard({ title, status: 'success', detail: '执行完成', answer }),
    );
    if (answerNeedsContinuation(answer)) {
      for (const chunk of splitLongText(answerContinuation(answer), FEISHU_TEXT_LIMIT))
        if (!(await reply(chunk))) throw new Error('飞书未返回续发消息标识');
    }
    trace?.finish('succeeded', 'sent', '飞书已确认回传');
  } catch {
    // 回复已经生成时不改写原卡片或重发，以免重复回复或覆盖已成功送达的内容。
    if (phase === 'delivery') {
      trace?.finish('failed', 'failed', '回复已生成，飞书回传未全部确认');
      console.error(`[Bot ${config.id}] 结果回传未确认，会话 ${session.id}`);
      return;
    }
    // 错误对象可能含有 CLI 输出或凭据，不向群内回传原文。
    const detail = cardId
      ? '任务执行或回传失败，请检查本机 Codex 和工作区。'
      : '无法发送任务卡片，未启动 Codex。';
    console.error(`[Bot ${config.id}] ${detail} 会话 ${session.id}`);
    trace?.finish('failed', phase === 'card' ? 'failed' : 'unknown', detail);
    if (cardId) await bot.updateCard(cardId, buildTaskCard({ title, status: 'failed', detail }));
    else await reply(detail);
  } finally {
    await markSessionIdle(sessions, session.id);
  }
}

/** 同一条事件可能重投，多次收到相同消息 ID 时只启动一次任务。 */
export function createSingleBotHandler(options: SingleBotOptions) {
  const { config, startedAt = Date.now() } = options;
  const seen = new Set<string>();

  return async (msg: IncomingMessage, bot: Speaker): Promise<void> => {
    const { openId } = await bot.getIdentity();
    if (!acceptMessage(msg, openId, startedAt) || seen.has(msg.messageId)) return;
    seen.add(msg.messageId);
    if (seen.size > 1000) seen.delete(seen.values().next().value!);

    const trace = options.activity?.receive(resolveMentions(msg.text, msg.mentions));
    try {
      await dispatch(options, msg, bot, openId, trace);
    } catch {
      trace?.finish('failed', 'unknown', '准备话题或回复消息时出错');
      console.error(`[Bot ${config.id}] 调用飞书或准备会话失败`);
    }
  };
}

// 命令和忙碌提示不启动 Codex，和实际执行的任务分开标记。
async function dispatch(
  options: SingleBotOptions,
  msg: IncomingMessage,
  bot: Speaker,
  openId: string,
  trace?: ActivityTrace,
): Promise<void> {
  const { config, sessions } = options;
  const target = msg.mentions.find((mention) => mention.openId === openId)!;
  const text = resolveMentions(msg.text.replaceAll(target.key, ''), msg.mentions);
  const reply = async (content: string): Promise<void> => {
    const sent = await bot.reply(msg.messageId, content, !!msg.threadId || !!msg.rootId);
    trace?.finish(
      sent ? 'handled' : 'failed',
      sent ? 'sent' : 'failed',
      sent ? '机器人直接回复，未调用 Codex' : '飞书未确认回复',
      content,
    );
  };
  const command = parseCommand(text);
  const cli = parseCliRequest(text);
  const question = cli?.prompt ?? text;
  if (command?.name === 'cd' && !command.path) {
    await reply(`当前工作目录：${config.workspaceDir}`);
    return;
  }
  if (command || cli?.cliId === 'claude' || !question) {
    await reply('单机器人模式使用固定工作区。请 @ 我后输入任务，使用 /cd 查看目录。');
    return;
  }

  const { session, isNew } = await sessions.resolve(msg, 'codex', config.id, config.workspaceDir);
  if (!isNew && session.status !== 'idle') {
    await reply('当前话题暂时无法接收新任务，请稍后重试。');
    return;
  }
  await sessions.transition(session.id, 'active');
  console.log(`[Bot ${config.id}] 收到新任务，会话 ${session.id}`);
  // 先结束飞书事件回调，任务卡片和 CLI 在后台处理。
  void runTask(options, { session, question, msg, bot, trace }).catch(() => {
    console.error(`[Bot ${config.id}] 回复或会话收尾失败`);
  });
}
