/**
 * 验证实时订阅、运行历史的统计口径和演示数据隔离。
 * @author Codex
 * @date 2026-12-21
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, renderHook } from '@testing-library/react';

import { installBrowser } from './browser';
import { useDashboard } from '../src/hooks/use-dashboard';
import { matchRun, summarize } from '../src/utils/dashboard';
import { FEISHU_TASK, workspaceRows } from '../src/utils/activity';
import type { ActivityRun, ActivitySnapshot } from '../src/types/Activity';
import {
  statusClass,
  filterRuns,
  STATUS_LABELS,
  DELIVERY_LABELS,
} from '../src/pages/Activity/utils/activity';

const ACTIVE: ActivityRun = {
  id: '22f7deec-0000-4228-9183-3041c547be07',
  source: 'live',
  status: 'running',
  delivery: 'pending',
  message: '查看前端状态',
  receivedAt: '2026-12-21T03:40:00.000Z',
  steps: [{ kind: 'progress', at: '2026-12-21T03:40:01.000Z', text: '正在检查测试' }],
};
const SNAPSHOT: ActivitySnapshot = {
  version: 1,
  connection: 'online',
  updatedAt: ACTIVE.receivedAt,
  runs: [ACTIVE],
};

// 模拟浏览器自动重连，测试期间不访问看板端口或飞书。
const StreamEvent = Event;
class LocalStream extends EventTarget {
  static readonly CLOSED = 2;
  readyState = 0;
  static current?: LocalStream;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: (() => void) | null = null;
  closed = false;

  constructor(readonly url: string) {
    super();
    LocalStream.current = this;
  }

  // 模拟一帧完整快照。
  send(snapshot: ActivitySnapshot): void {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(snapshot) }));
  }

  // 标记已清理，让测试能够区分原生重连和用户主动刷新。
  close(): void {
    this.closed = true;
  }
}

test('演示空间不连接实况；进入专页后订阅、恢复、刷新和离开均不污染演示记录', (context) => {
  installBrowser(context);
  const original = Object.getOwnPropertyDescriptor(globalThis, 'EventSource');
  Object.defineProperty(globalThis, 'EventSource', { value: LocalStream, configurable: true });
  context.after(() => {
    if (original) Object.defineProperty(globalThis, 'EventSource', original);
    else Reflect.deleteProperty(globalThis, 'EventSource');
  });
  const { result, rerender } = renderHook((visible: boolean) => useDashboard(visible), {
    initialProps: false,
  });
  const demoRows = result.current.rows;
  assert.equal(LocalStream.current, undefined);
  rerender(true);
  const stream: LocalStream = LocalStream.current!;
  assert.equal(stream.url, '/api/dashboard/developer1/stream');
  act(() => stream.send(SNAPSHOT));
  assert.equal(result.current.activity.stream, 'live');
  assert.equal(result.current.activity.snapshot?.runs[0].message, ACTIVE.message);
  assert.equal(result.current.rows, demoRows);
  act(() => {
    stream.onerror?.();
  });
  assert.equal(result.current.activity.stream, 'reconnecting');
  act(() => stream.send(SNAPSHOT));
  assert.equal(result.current.activity.stream, 'live');
  act(() => {
    stream.dispatchEvent(new StreamEvent('unavailable'));
  });
  assert.equal(result.current.activity.stream, 'error');
  act(() => result.current.activity.refresh());
  assert.ok(stream.closed);
  act(() => stream.send(SNAPSHOT));
  assert.equal(result.current.activity.stream, 'connecting');
  const replacement: LocalStream = LocalStream.current!;
  rerender(false);
  assert.ok(replacement.closed);
  assert.equal(result.current.activity.snapshot, null);
});

test('本地历史关联 developer1，过滤机器人直接回复，消息、步骤和最终回复均可搜索', () => {
  const agent = { id: 'developer1', engine: 'Codex', name: '单任务开发者' };
  const runs: ActivityRun[] = [
    ACTIVE,
    { ...ACTIVE, id: 'handled', status: 'handled', reply: '内置命令' },
    { ...ACTIVE, id: 'failed', status: 'failed', delivery: 'failed', reply: '尚未成功回传' },
  ];
  const rows = workspaceRows({ agents: [agent], schedules: [], runs: [] }, runs);
  assert.equal(rows.length, 2);
  assert.ok(matchRun(rows[0], { scheduleId: FEISHU_TASK, agentId: agent.id, status: 'running' }));
  assert.equal(rows[1].status, 'failed');
  assert.equal(rows[0].activityId, ACTIVE.id);
  assert.equal(filterRuns(runs, '前端', 'running').length, 1);
  assert.equal(filterRuns(runs, '检查测试', '').length, 3);
  assert.equal(filterRuns(runs, '成功回传', '')[0].id, 'failed');
});

test('等待确认和取消可单独筛选，与已处理消息一起保留在实况并排除出任务统计', () => {
  const run = { ...ACTIVE, finishedAt: '2026-12-21T03:40:03.000Z', delivery: 'sent' as const };
  const runs: ActivityRun[] = [
    { ...run, id: 'waiting', status: 'waiting', reply: '请选择添加位置' },
    { ...run, id: 'cancelled', status: 'cancelled', reply: '已停止' },
    { ...run, id: 'handled', status: 'handled', reply: '内置命令' },
    { ...run, id: 'history', source: 'history', status: 'waiting', delivery: 'unknown', reply: '审批' },
    { ...run, id: 'done', status: 'succeeded' },
  ];

  assert.equal(STATUS_LABELS.waiting, '等待确认');
  assert.equal(STATUS_LABELS.cancelled, '已取消');
  assert.doesNotMatch(statusClass('waiting'), /succeeded|failed/);
  assert.doesNotMatch(statusClass('cancelled'), /succeeded|failed|running/);
  assert.deepEqual(filterRuns(runs, '位置', 'waiting'), [runs[0]]);
  assert.deepEqual(filterRuns(runs, '', 'cancelled'), [runs[1]]);
  assert.deepEqual(filterRuns(runs, '', 'handled'), [runs[2]]);
  const history = filterRuns(runs, '审批', 'waiting')[0];
  assert.equal(DELIVERY_LABELS[history.delivery], '回传未确认');

  const rows = workspaceRows({ agents: [], schedules: [], runs: [] }, runs);
  assert.deepEqual(
    rows.map((row) => row.activityId),
    ['done'],
  );
  assert.deepEqual(summarize(rows), { total: 1, failures: 0, success: 100, average: 3 });
});
