/**
 * 验证单机器人运行快照的持久化、脱敏与进程重启恢复。
 * @author Codex
 * @date 2026-12-21
 */
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';

import { BotActivity, type ActivityRun, type ActivitySnapshot } from '../src/core/bot-activity.js';

// 每个用例写入独立临时目录，读到的是看板可见的落盘结果。
async function fixture(context: TestContext) {
  const root = await mkdtemp(join(tmpdir(), 'bot-activity-'));
  context.after(() => rm(root, { recursive: true, force: true }));
  const file = join(root, 'activity.json');
  const store = await BotActivity.open(file, ['sample-key']);
  const read = async (writer = store): Promise<ActivitySnapshot> => {
    await writer.flush();
    return JSON.parse(await readFile(file, 'utf8'));
  };
  return { store, file, read };
}

test('提交前可见执行中的记录，回复生成后等待回传，过期事件不覆盖最终状态', async (context) => {
  const { store, read } = await fixture(context);
  store.connection('online');
  const task = store.receive('消息 sample-key ou_123456789');
  assert.equal((await read()).runs[0].status, 'received');
  task.started();
  task.onEvent({ type: 'result', phase: 'commentary', answer: '后台核对 token=private-token' });
  task.onEvent({ type: 'error', message: 'raw-error' });
  const running = await read();
  assert.equal(running.connection, 'online');
  assert.equal(running.runs[0].status, 'running');
  assert.equal(running.runs[0].reply, undefined);
  assert.equal(running.runs[0].steps.at(-1)?.kind, 'progress');
  task.generated('结果 /Users/example/project Bearer mock-credential');
  const pending = (await read()).runs[0];
  assert.equal(pending.status, 'replying');
  assert.equal(pending.delivery, 'pending');
  assert.match(pending.reply!, /结果/);
  task.finish('succeeded', 'sent', '已送达');
  task.onEvent({ type: 'result', answer: 'late-event' });
  const [done] = (await read()).runs;
  assert.equal(done.id, pending.id);
  assert.ok(done.finishedAt);
  assert.equal(done.steps.at(-1)?.kind, 'delivered');
  assert.doesNotMatch(
    JSON.stringify(done),
    /sample-key|ou_123456789|private-token|raw-error|example|mock-credential|late-event/,
  );
});

test('重启后保留历史和已送达的记录，只把未结束的任务标为中断', async (context) => {
  const { store, file, read } = await fixture(context);
  const time = '2020-01-01T00:00:00.000Z';
  const history: ActivityRun = {
    id: 'old-turn',
    receivedAt: time,
    finishedAt: time,
    source: 'history',
    status: 'succeeded',
    delivery: 'unknown',
    message: '历史消息',
    reply: '历史结果 sample-key',
    steps: [{ at: time, kind: 'generated', text: '已生成' }],
  };
  await store.importHistory([history, history]);
  const unfinished = store.receive('未结束');
  const other = store.receive('已结束');
  unfinished.started();
  other.finish('handled', 'sent', '已回复', '直接答复');
  unfinished.generated('待回传');
  await store.flush();
  const reopened = await BotActivity.open(file);
  const stop = reopened.start();
  try {
    const { runs } = await read(reopened);
    assert.equal(runs.length, 3);
    assert.deepEqual(
      runs.map((run) => run.status),
      ['handled', 'interrupted', 'succeeded'],
    );
    assert.equal(runs[0].reply, '直接答复');
    assert.equal(runs[1].reply, '待回传');
    assert.equal(runs[1].delivery, 'unknown');
    assert.ok(runs[1].finishedAt);
    assert.equal(runs[2].source, 'history');
    assert.doesNotMatch(JSON.stringify(runs), /old-turn|sample-key/);
  } finally {
    stop();
  }
});
