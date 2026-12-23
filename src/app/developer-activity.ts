/**
 * 飞书实况只跟踪单任务开发者的用户消息。团队入口和独立入口共用一份脱敏快照。
 */
import { join } from 'node:path';

import type { Bot } from '../im/lark.js';
import type { BotConfig } from '../core/bot-registry.js';
import { BotActivity, type ActivityTrace } from '../core/bot-activity.js';

// 两种启动方式共用心跳、历史记录和脱敏规则。看板不可用时仍继续接收任务。
export async function startDeveloperActivity(
  config: BotConfig,
  env: NodeJS.ProcessEnv,
): Promise<BotActivity | undefined> {
  if (config.id !== 'developer1') return;
  try {
    const secrets = Object.entries(env)
      .filter(([key]) => /SECRET|TOKEN|PASSWORD|API_KEY|WEBHOOK|APP_ID/.test(key))
      .map(([, value]) => value ?? '');
    const activity = await BotActivity.open(
      join('data', 'single', config.id, 'activity.json'),
      [...secrets, config.appId, config.appSecret],
      config.workspaceDir,
    );
    activity.start();
    return activity;
  } catch {
    console.warn('[看板] 无法打开运行记录，本次仅处理飞书消息');
  }
}

// 只包装命令和忙碌提示的直接回复。执行任务时使用原始 bot，避免首卡、续文和通知重复计数。
export function observeDirectReplies(
  bot: Bot,
  store: BotActivity | undefined,
  message: string,
): Bot {
  if (!store) return bot;
  const record = async (text: string, send: () => Promise<string | undefined>) => {
    const trace = store.receive(message);
    try {
      const id = await send();
      trace.finish(
        id ? 'handled' : 'failed',
        id ? 'sent' : 'failed',
        id ? '机器人已直接回复' : '飞书未确认回复',
        text,
      );
      return id;
    } catch (error) {
      trace.finish('failed', 'failed', '飞书未确认回复');
      throw error;
    }
  };
  return {
    ...bot,
    reply: (id, text, thread) => {
      // 管理命令可能包含 CLI 会话标识、本地路径或原始异常，实况只展示摘要。
      const summary = /(?:^|\s)\/(?:status|resume|cd)(?:\s|$)/.test(message)
        ? '请在飞书查看会话信息。'
        : text;
      return record(summary, () => bot.reply(id, text, thread));
    },
    replyCard: (id, card, thread) =>
      record('已回复命令卡片，请在飞书查看。', () => bot.replyCard(id, card, thread)),
  };
}

// 卡片更新和全部续发都成功才记为已回传。失败时保留已有答复，不泄露原始异常。
export async function recordDelivery(
  trace: ActivityTrace | undefined,
  status: 'succeeded' | 'waiting' | 'cancelled' | 'failed',
  reply: string,
  send: () => Promise<void>,
): Promise<void> {
  if (status === 'succeeded') trace?.generated(reply);
  try {
    await send();
    trace?.finish(status, 'sent', '飞书已确认回传', reply);
  } catch (error) {
    trace?.finish(
      status === 'cancelled' ? 'cancelled' : 'failed',
      'failed',
      '飞书回传未全部确认',
      reply,
    );
    throw error;
  }
}
