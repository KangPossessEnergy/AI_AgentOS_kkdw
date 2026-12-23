import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';

import { continueApprovalFlow } from '../src/app/approval-runner.js';
import type { executeCli } from '../src/app/cli-execution.js';
import type { AppRuntime } from '../src/app/runtime.js';
import type { ApprovalFlow } from '../src/core/approval.js';
import { BotActivity, type ActivitySnapshot } from '../src/core/bot-activity.js';
import type { BotConfig } from '../src/core/bot-registry.js';
import { SessionManager } from '../src/core/session-manager.js';
import type { Bot } from '../src/im/lark.js';

// 仅模拟审批回调后的执行和飞书接口，使用真实会话及脱敏快照。
async function setup(context: TestContext) {
  const root = await mkdtemp(join(tmpdir(), 'approval-activity-'));
  context.after(() => rm(root, { recursive: true, force: true }));
  const file = join(root, 'activity.json');
  const activity = await BotActivity.open(file, ['test-secret']);
  const read = async () => {
    await activity.flush();
    const snapshot: ActivitySnapshot = JSON.parse(await readFile(file, 'utf8'));
    return snapshot.runs[0];
  };
  const config = { id: 'developer1' } as BotConfig;
  const sessions = new SessionManager();
  const { session } = await sessions.resolve(
    { messageId: 'msg', chatId: 'chat', threadId: 'thread', rootId: '' },
    'codex',
    config.id,
    root,
  );
  await sessions.setCliSessionId(session.id, 'cli');
  await sessions.transition(session.id, 'active');
  const flow: ApprovalFlow = {
    botId: config.id,
    sessionId: session.id,
    token: 'approval',
    taskId: 'task',
    status: 'approved',
    expiresAt: new Date().toISOString(),
    originalMessageId: 'msg',
    ownerOpenId: 'owner',
    replyInThread: true,
    request: {
      operation: '模拟操作',
      detail: '内部审批详情',
      impact: '模拟',
      rollback: '模拟',
    },
  };
  const run = new AbortController();
  const runtime = {
    sessions,
    activeRuns: new Map([[session.id, { controller: run, ownerOpenId: flow.ownerOpenId }]]),
    botRuntimes: new Map([[config.id, { activity }]]),
    contextWindows: new Map(),
  } as AppRuntime;
  const updates: string[] = [];
  const bot: Pick<Bot, 'replyCard' | 'updateCard' | 'replyMention' | 'reply'> = {
    replyCard: async () => 'progress',
    updateCard: async (_id, card) => {
      updates.push(JSON.stringify(card));
    },
    replyMention: async () => 'notice',
    reply: async () => 'chunk',
  };
  const resume = (execute: typeof executeCli) =>
    continueApprovalFlow({ runtime, config, bot: bot as Bot, flow, run, execute });
  const assertReleased = () => {
    assert.equal(sessions.get(session.id)?.status, 'idle');
    assert.equal(runtime.activeRuns.has(session.id), false);
  };
  return { bot, flow, run, resume, read, updates, assertReleased };
}

test('审批续跑展示脱敏工具和回复，等最后一段飞书确认后才标记已送达', async (context) => {
  const { bot, resume, read, assertReleased } = await setup(context);
  const answer = '甲'.repeat(6000) + '乙'.repeat(4000);
  const chunks: string[] = [];
  const pending: string[] = [];
  bot.reply = async (_id, chunk) => {
    chunks.push(chunk);
    pending.push((await read()).delivery);
    return 'chunk';
  };
  await resume(async (_adapter, _prompt, _cwd, _id, _signal, _stop, onEvent) => {
    onEvent?.({
      type: 'tool_start',
      label: '运行命令',
      toolName: 'Bash',
      toolUseId: 'tool',
      command: 'echo test-secret',
    });
    onEvent?.({ type: 'tool_end', toolUseId: 'tool', failed: false, exitCode: 0 });
    return { answer };
  });
  const row = await read();
  assert.equal(row.status, 'succeeded');
  assert.equal(row.delivery, 'sent');
  assert.equal(row.reply, answer);
  assert.equal(row.steps.find((step) => step.kind === 'tool_start')?.outcome, 'succeeded');
  assert.doesNotMatch(JSON.stringify(row), /内部审批详情|test-secret/);
  assert.equal(chunks.join(''), '乙'.repeat(4000));
  assert.deepEqual(pending, ['pending', 'pending']);
  assertReleased();
});

test('续发无回执时保留已生成回复，不重写原卡片', async (context) => {
  const { bot, resume, read, updates, assertReleased } = await setup(context);
  bot.reply = async () => undefined;
  const answer = '答'.repeat(6500);
  await resume(async () => ({ answer }));
  const row = await read();
  assert.equal(row.status, 'failed');
  assert.equal(row.delivery, 'failed');
  assert.equal(row.reply, answer);
  assert.equal(updates.length, 1);
  assertReleased();
});

test('审批进度卡无标识时释放会话并阻止执行', async (context) => {
  const { bot, resume, read, assertReleased } = await setup(context);
  bot.replyCard = async () => undefined;
  await assert.rejects(
    resume(async () => assert.fail('不应执行')),
    /message_id/,
  );
  const row = await read();
  assert.equal(row.status, 'failed');
  assert.equal(row.delivery, 'failed');
  assert.equal(
    row.steps.some((step) => step.kind === 'started'),
    false,
  );
  assertReleased();
});

test('取消与执行失败分别记录，状态卡回执独立于执行结果', async (context) => {
  for (const cancel of [true, false]) {
    const { flow, run, resume, read, assertReleased } = await setup(context);
    flow.status = 'rejected';
    await resume(async () => {
      if (cancel) run.abort();
      throw new Error('内部异常');
    });
    const row = await read();
    assert.match(row.message, /拒绝/);
    assert.equal(row.status, cancel ? 'cancelled' : 'failed');
    assert.equal(row.delivery, 'sent');
    assert.doesNotMatch(JSON.stringify(row), /内部异常/);
    assertReleased();
  }
});
