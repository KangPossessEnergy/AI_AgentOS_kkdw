import type { Bot } from '../im/lark.js';
import { buildTaskCard, sendAnswerContinuation, ThrottledCardUpdater } from '../im/card.js';
import type { BotConfig } from '../core/bot-registry.js';
import { formatApprovalDecision, type ApprovalFlow } from '../core/approval.js';
import { TaskProgressTracker } from '../core/task-progress.js';
import { getCliAdapter } from '../cli/registry.js';
import { executeCli } from './cli-execution.js';
import { sendResultNotification } from './notification-service.js';
import { markSessionIdle } from './session-view.js';
import type { AppRuntime } from './runtime.js';

export async function continueApprovalFlow(options: {
  runtime: AppRuntime;
  bot: Bot;
  config: BotConfig;
  flow: ApprovalFlow;
  run: AbortController;
  execute?: typeof executeCli;
}): Promise<void> {
  const { bot, config, flow, run, runtime, execute = executeCli } = options;
  const session = runtime.sessions.get(flow.sessionId);
  if (!session) throw new Error('审批对应的会话已经失效');

  const adapter = getCliAdapter(session.cliId);
  const progress = new TaskProgressTracker(
    Date.now,
    runtime.contextWindows.get(session.id),
    false,
  );
  // 审批详情只交给原会话，实况仅展示用户可见的决策和后续执行。
  const decision =
    flow.status === 'approved'
      ? '审批已通过，正在继续执行'
      : flow.status === 'expired'
        ? '审批已超时，正在收束任务'
        : '审批已拒绝，正在收束任务';
  const trace = runtime.botRuntimes
    .get(config.id)
    ?.activity?.receive(decision, session.workspaceDir);
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let cardUpdater: ThrottledCardUpdater | undefined;
  let delivering = false;
  try {
    const progressCardMessageId = await bot.replyCard(
      flow.originalMessageId,
      buildTaskCard({
        title: adapter.displayName,
        status: 'running',
        detail: decision,
        progress: progress.snapshot(),
        abortSessionId: session.id,
      }),
      flow.replyInThread,
    );
    if (!progressCardMessageId) {
      throw new Error('飞书没有返回审批执行进度卡片的 message_id');
    }

    cardUpdater = new ThrottledCardUpdater((card) =>
      bot.updateCard(progressCardMessageId, card),
    );
    const renderProgress = () => {
      const snapshot = progress.snapshot();
      cardUpdater?.push(
        buildTaskCard({
          title: adapter.displayName,
          status: 'running',
          detail: snapshot.current || '正在处理审批结果',
          progress: snapshot,
          abortSessionId: session.id,
        }),
      );
    };
    heartbeat = setInterval(renderProgress, 1_000);
    heartbeat.unref();

    trace?.started(adapter.displayName);
    const result = await execute(
      adapter,
      formatApprovalDecision(flow),
      session.workspaceDir,
      session.cliSessionId,
      run.signal,
      [],
      (event) => {
        trace?.onEvent(event);
        if (
          event.type !== 'tool_start' &&
          event.type !== 'tool_end' &&
          event.type !== 'context'
        )
          return;
        progress.accept(event);
        renderProgress();
      },
    );
    clearInterval(heartbeat);
    if (result.sessionId) {
      await runtime.sessions.setCliSessionId(session.id, result.sessionId);
    }
    if (result.stats?.contextWindowTokens) {
      runtime.contextWindows.set(session.id, result.stats.contextWindowTokens);
    }
    delivering = true;
    const snapshot = progress.snapshot();
    trace?.cardStats(snapshot, result.stats);
    trace?.generated(result.answer);
    await cardUpdater.finish(
      buildTaskCard({
        title: adapter.displayName,
        status: 'success',
        detail:
          flow.status === 'approved' ? '审批通过，操作已继续并完成' : '审批未通过，任务已安全收束',
        progress: snapshot,
        answer: result.answer,
        stats: result.stats,
      }),
    );
    await sendAnswerContinuation(result.answer, (chunk) =>
      bot.reply(flow.originalMessageId, chunk, flow.replyInThread),
    );
    trace?.finish('succeeded', 'sent', '飞书已确认回传');
    await sendResultNotification({
      bot,
      replyToMessageId: flow.originalMessageId,
      target: { openId: flow.ownerOpenId, name: '' },
      text:
        flow.status === 'approved'
          ? '审批已通过，开发者已继续执行。'
          : '审批未通过，开发者已停止该操作。',
      replyInThread: flow.replyInThread,
    });
  } catch (error) {
    clearInterval(heartbeat);
    if (!cardUpdater) {
      trace?.finish('failed', 'failed', '审批进度卡片未确认，未启动执行。');
      throw error;
    }
    // 终卡可能已经送达，不能用失败卡覆盖正文或重发已成功的分段。
    if (delivering) {
      trace?.finish('failed', 'failed', '审批回复已生成，飞书回传未全部确认。');
      console.error('[审批] 结果回传未确认');
      return;
    }
    const aborted = run.signal.aborted;
    const status = aborted ? 'cancelled' : 'failed';
    const detail = aborted ? '审批结果处理已停止。' : '审批结果处理没有完成。';
    try {
      await cardUpdater.finish(
        buildTaskCard({
          title: adapter.displayName,
          status,
          detail,
          technicalDetail: aborted ? undefined : (error as Error).message,
          progress: progress.snapshot(),
        }),
      );
      trace?.finish(status, 'sent', detail, detail);
    } catch (deliveryError) {
      trace?.finish(status, 'failed', '审批处理状态回传未确认。', detail);
      throw deliveryError;
    }
  } finally {
    clearInterval(heartbeat);
    const active = runtime.activeRuns.get(session.id);
    if (!active || active.controller === run) {
      runtime.activeRuns.delete(session.id);
      await markSessionIdle(runtime.sessions, session.id);
    }
  }
}
