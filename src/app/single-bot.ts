/**
 * 只处理启动后明确 @ 指定机器人的用户消息，不加载团队调度和审批续跑。
 */
import { CodexAdapter } from '../cli/codex-adapter.js';
import { runCli } from '../cli/runner.js';
import type { CliPromptInput } from '../cli/types.js';
import type { BotConfig } from '../core/bot-registry.js';
import { parseCommand, parseCliRequest } from '../core/command-parser.js';
import type { Session, SessionManager } from '../core/session-manager.js';
import {
  answerContinuation,
  answerNeedsContinuation,
  buildTaskCard,
  splitLongText,
} from '../im/card.js';
import {
  FEISHU_TEXT_LIMIT,
  type Bot,
  type IncomingMessage,
} from '../im/lark.js';
import { resolveMentions } from '../im/message-parser.js';
import { markSessionIdle } from './session-view.js';

// 保留 Codex 的事件解析，不启用全权限参数，也不注入团队调度工具。
export class WorkspaceCodexAdapter extends CodexAdapter {
  private args(
    prompt: string,
    input: CliPromptInput,
    sessionId?: string,
  ): string[] {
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

  override buildResumeArgs(
    prompt: string,
    sessionId: string,
    input: CliPromptInput,
  ): string[] {
    return this.args(prompt, input, sessionId);
  }
}

type Speaker = Pick<Bot, 'getIdentity' | 'reply' | 'replyCard' | 'updateCard'>;

interface SingleBotOptions {
  config: BotConfig;
  sessions: SessionManager;
  startedAt?: number;
  execute?: typeof runCli;
}

const adapter = new WorkspaceCodexAdapter();

/** 只接受明确提及当前机器人的新用户消息，不依赖显示名或正文中的 @ 字符。 */
function acceptMessage(
  msg: IncomingMessage,
  openId: string,
  startedAt: number,
): boolean {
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
}

async function runTask(
  { config, sessions, execute = runCli }: SingleBotOptions,
  task: Task,
): Promise<void> {
  const { session, question, msg, bot } = task;
  const inThread = !!msg.threadId || !!msg.rootId;
  const reply = (text: string) => bot.reply(msg.messageId, text, inThread);
  const title = adapter.displayName;
  let cardId: string | undefined;
  try {
    // 配置改变后，已有话题也要切换目录并清除旧的 Codex 上下文。
    const current = await sessions.setWorkspaceDir(
      session.id,
      config.workspaceDir,
    );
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

    const prompt = [
      config.role,
      config.systemPrompt,
      '请在当前工作区内处理任务，用中文简明答复。',
      question,
    ]
      .filter(Boolean)
      .join('\n\n');
    const result = await execute({
      adapter,
      cwd: current.workspaceDir,
      sessionId: current.cliSessionId,
      prompt,
    });
    if (result.sessionId)
      await sessions.setCliSessionId(session.id, result.sessionId);
    const answer = result.answer;
    await bot.updateCard(
      cardId,
      buildTaskCard({ title, status: 'success', detail: '执行完成', answer }),
    );
    if (answerNeedsContinuation(answer)) {
      for (const chunk of splitLongText(
        answerContinuation(answer),
        FEISHU_TEXT_LIMIT,
      ))
        await reply(chunk);
    }
  } catch {
    // 错误对象可能含有 CLI 输出或凭据，不向群内回传原文。
    const detail = cardId
      ? '任务执行或回传失败，请检查本机 Codex 和工作区。'
      : '无法发送任务卡片，未启动 Codex。';
    console.error(`[Bot ${config.id}] ${detail} 会话 ${session.id}`);
    if (cardId)
      await bot.updateCard(
        cardId,
        buildTaskCard({ title, status: 'failed', detail }),
      );
    else await reply(detail);
  } finally {
    await markSessionIdle(sessions, session.id);
  }
}

/** 同一条事件可能重投，多次收到相同消息 ID 时只启动一次任务。 */
export function createSingleBotHandler(options: SingleBotOptions) {
  const { config, sessions, startedAt = Date.now() } = options;
  const seen = new Set<string>();

  return async (msg: IncomingMessage, bot: Speaker): Promise<void> => {
    const { openId } = await bot.getIdentity();
    if (!acceptMessage(msg, openId, startedAt) || seen.has(msg.messageId))
      return;
    seen.add(msg.messageId);
    if (seen.size > 1000) seen.delete(seen.values().next().value!);

    const target = msg.mentions.find((mention) => mention.openId === openId)!;
    const text = resolveMentions(
      msg.text.replaceAll(target.key, ''),
      msg.mentions,
    );
    const reply = (content: string) =>
      bot.reply(msg.messageId, content, !!msg.threadId || !!msg.rootId);
    const command = parseCommand(text);
    const cli = parseCliRequest(text);
    const question = cli?.prompt ?? text;
    if (command?.name === 'cd' && !command.path) {
      await reply(`当前工作目录：${config.workspaceDir}`);
      return;
    }
    if (command || cli?.cliId === 'claude' || !question) {
      await reply(
        '单机器人模式使用固定工作区。请 @ 我后输入任务，使用 /cd 查看目录。',
      );
      return;
    }

    const { session, isNew } = await sessions.resolve(
      msg,
      'codex',
      config.id,
      config.workspaceDir,
    );
    if (!isNew && session.status !== 'idle') {
      await reply('当前话题暂时无法接收新任务，请稍后重试。');
      return;
    }
    await sessions.transition(session.id, 'active');
    console.log(`[Bot ${config.id}] 收到新任务，会话 ${session.id}`);
    // 先结束飞书事件回调，任务卡片和 CLI 在后台处理。
    void runTask(options, { session, question, msg, bot }).catch(() => {
      console.error(`[Bot ${config.id}] 回复或会话收尾失败`);
    });
  };
}
