import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { ThrottledCardUpdater } from '../src/im/card.js';

// 用虚拟时钟模拟飞书回执，每次推进后等待本次请求的 Promise 处理完成。
function clock(context: TestContext) {
  context.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
  return async (ms: number) => {
    context.mock.timers.tick(ms);
    await setImmediate();
  };
}

test('进度遵守一秒窗口，快速回执不提前发送，短任务不等待下一次更新', async (context) => {
  const tick = clock(context);
  const sent: unknown[] = [];
  const updater = new ThrottledCardUpdater(async ({ seq }) => {
    sent.push(seq);
    if (seq === 2) await new Promise((resolve) => setTimeout(resolve, 300));
  });
  updater.push({ seq: 1 });
  await tick(999);
  updater.push({ seq: 2 });
  assert.deepEqual(sent, []);
  await tick(1);
  updater.push({ seq: 3 });
  await tick(300);
  await tick(699);
  assert.deepEqual(sent, [2]);
  await tick(1);
  updater.push({ seq: 4 });
  await updater.finish({ seq: '完成' });
  await tick(1000);
  assert.deepEqual(sent, [2, 3, '完成']);
});

test('慢网只保留最新进度，终态仅等在途请求，旧进度不能覆盖终态', async (context) => {
  const tick = clock(context);
  const sent: unknown[] = [];
  const updater = new ThrottledCardUpdater(async ({ seq }) => {
    sent.push([seq, Date.now()]);
    await new Promise((resolve) => setTimeout(resolve, 3000));
  });
  for (let seq = 1; seq <= 6; seq++) {
    updater.push({ seq });
    await tick(1000);
  }
  assert.deepEqual(sent, [
    [1, 1000],
    [4, 4000],
  ]);
  const done = updater.finish({ seq: '审批' });
  updater.push({ seq: 7 });
  await updater.finish({ seq: '重复' });
  await tick(999);
  assert.equal(sent.length, 2);
  await tick(1);
  assert.deepEqual(sent.at(-1), ['审批', 7000]);
  await tick(3000);
  await done;
  assert.equal(sent.length, 3);
});

test('取消会等待在途回执并清空待发快照', async (context) => {
  const tick = clock(context);
  const sent: unknown[] = [];
  const updater = new ThrottledCardUpdater(async ({ seq }) => {
    sent.push(seq);
    await new Promise((resolve) => setTimeout(resolve, 2000));
  });
  updater.push({ seq: 1 });
  await tick(1000);
  updater.push({ seq: 2 });
  await tick(1000);
  let cancelled = false;
  const done = updater.cancel().then(() => {
    cancelled = true;
  });
  await tick(999);
  assert.equal(cancelled, false);
  await tick(1);
  assert.equal(cancelled, true);
  await done;
  await updater.finish({ seq: '迟到' });
  assert.deepEqual(sent, [1]);
});

test('飞书拒绝进度后仍能更新，终态发送失败必须告知调用方', async (context) => {
  const tick = clock(context);
  const sent: unknown[] = [];
  const updater = new ThrottledCardUpdater(async ({ seq }) => {
    sent.push(seq);
    if (seq === 1) throw new Error('限流');
    if (seq === '完成') throw new Error('终态未送达');
  });
  updater.push({ seq: 1 });
  await tick(1000);
  updater.push({ seq: 2 });
  await tick(1000);
  await assert.rejects(updater.finish({ seq: '完成' }), /终态未送达/);
  assert.deepEqual(sent, [1, 2, '完成']);
});
