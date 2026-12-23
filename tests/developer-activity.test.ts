/**
 * 使用隔离快照核对团队入口回执，测试不接入飞书或真实 Codex。
 */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { test, type TestContext } from 'node:test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  observeDirectReplies,
  recordDelivery,
  startDeveloperActivity,
} from '../src/app/developer-activity.js';
import { BotActivity, type ActivitySnapshot } from '../src/core/bot-activity.js';
import type { BotConfig } from '../src/core/bot-registry.js';
import { TaskProgressTracker } from '../src/core/task-progress.js';
import { answerContinuation, sendAnswerContinuation } from '../src/im/card.js';
import type { Bot } from '../src/im/lark.js';

async function fixture(t: TestContext) {
  const root = await mkdtemp(join(tmpdir(), 'developer-activity-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const file = join(root, 'activity.json');
  const store = await BotActivity.open(file, ['test-credential']);
  const read = async () => {
    await store.flush();
    const data: ActivitySnapshot = JSON.parse(await readFile(file, 'utf8'));
    return data;
  };
  return { store, read };
}

test('仅跟踪单任务开发者，命令和忙碌提示不泄露会话标识', async (t) => {
  const { store, read } = await fixture(t);
  assert.equal(await startDeveloperActivity({ id: 'other' } as BotConfig, {}), undefined);
  const bot = { reply: async () => 'sent', replyCard: async () => 'card' } as unknown as Bot;
  assert.equal(observeDirectReplies(bot, undefined, '问题'), bot);
  const direct = observeDirectReplies(bot, store, '@单任务开发者 /status');
  await direct.reply('msg', 'CLI 会话：internal-session');
  await observeDirectReplies(bot, store, '问题').reply('msg', '忙碌中');
  const { runs } = await read();
  assert.equal(runs.length, 2);
  assert.ok(runs.every((r) => r.status === 'handled' && r.delivery === 'sent'));
  assert.equal(runs[0].reply, '忙碌中');
  assert.doesNotMatch(JSON.stringify(runs), /internal-session/);
});

test('同一话题的确认与续跑分开记录，回传时展示同一份卡片耗时和用量', async (t) => {
  const { store, read } = await fixture(t);
  const first = store.receive('选择位置');
  first.started();
  await recordDelivery(first, 'waiting', '请选择添加位置', async () => {});
  const second = store.receive('加在标题');
  second.started();
  const clock = new TaskProgressTracker(() => 0);
  for (let i = 0; i < 62; i++) {
    const start = {
      type: 'tool_start' as const,
      toolName: 'Bash',
      label: '运行命令',
      toolUseId: String(i),
      command: 'echo test-credential',
    };
    second.onEvent(start);
    clock.accept(start);
    second.onEvent({ type: 'tool_end', toolUseId: String(i), failed: false });
  }
  second.cardStats({ ...clock.snapshot(), elapsedMs: 28100 }, { totalTokens: 7101747 });
  await recordDelivery(second, 'succeeded', '已修改', async () => {
    const { runs } = await read();
    assert.equal(runs[0].status, 'replying');
    assert.equal(runs[0].delivery, 'pending');
  });
  const { runs } = await read();
  assert.deepEqual(
    runs.map((x) => [x.status, x.delivery]),
    [
      ['succeeded', 'sent'],
      ['waiting', 'sent'],
    ],
  );
  assert.equal(runs[0].toolCount, 62);
  assert.equal(runs[0].steps.length, 120);
  assert.equal(runs[0].totalTokens, 7101747);
  assert.equal(runs[0].cardDurationMs, 28100);
  assert.doesNotMatch(JSON.stringify(runs), /test-credential/);
});

test('长回复保留换行和完整字符，续发未确认时不能标为成功', async (t) => {
  const { store, read } = await fixture(t);
  const trace = store.receive('长回复');
  const answer =
    '中'.repeat(5999) + '😄' + '文'.repeat(2997) + '😄' + '末'.repeat(2800) + '\n\n  缩进';
  const chunks: string[] = [];
  await sendAnswerContinuation(answer, async (chunk) => {
    chunks.push(chunk);
    return 'ok';
  });
  assert.equal(chunks.join(''), answerContinuation(answer));
  assert.ok(chunks.every((chunk) => chunk.length <= 3000 && !/[\uD800-\uDBFF]$/.test(chunk)));
  assert.ok(chunks[0].startsWith('😄'));
  await assert.rejects(
    recordDelivery(trace, 'succeeded', answer, () =>
      sendAnswerContinuation(answer, async () => undefined),
    ),
  );
  trace.finish('succeeded', 'sent', '迟到的回执');
  const { runs } = await read();
  assert.equal(runs[0].delivery, 'failed');
  assert.equal(runs[0].reply, answer);
});
