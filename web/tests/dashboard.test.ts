/**
 * 验证自然日、统计口径和演示记录的一致性。
 * @author Codex
 * @date 2026-12-21
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import type { Run } from '../src/types/Dashboard';
import { createDemo } from '../src/mock/dashboard';
import { dailyStats, duration, getRows, matchRun, summarize } from '../src/utils/dashboard';

const midnight = new Date(2027, 0, 1);
const run: Run = {
  id: 'r1', scheduleId: 'job', startedAt: midnight.toISOString(), status: 'succeeded',
};

test('按本地午夜跨年分组，补齐空日期且不计入区间外记录', () => {
  const before = { ...run, id: 'r2', startedAt: new Date(+midnight - 1).toISOString() };
  const outside = { ...run, id: 'r3', startedAt: new Date(2026, 11, 29).toISOString() };
  const days = dailyStats([run, before, outside], midnight, 3);
  assert.deepEqual(days.map(day => [day.date, day.total]), [
    ['2026-12-30', 0], ['2026-12-31', 1], ['2027-01-01', 1],
  ]);
  assert.equal(days[0].success, null);
  assert.equal(days[0].average, null);
});

test('成功率只看成功和失败，平均耗时仅计有完成时间的已结束记录', () => {
  const stats = summarize([
    run,
    { ...run, status: 'failed', completedAt: new Date(+midnight + 2500).toISOString() },
    { ...run, status: 'skipped', completedAt: midnight.toISOString() },
    { ...run, status: 'running' },
  ]);
  assert.deepEqual(stats, { total: 4, success: 50, average: 2.5, failures: 1 });
});

test('小于一秒的记录保留毫秒精度，没有完成时间时不显示耗时', () => {
  assert.equal(duration(run), '—');
  assert.equal(duration({ ...run, completedAt: new Date(+midnight + 13).toISOString() }), '13 毫秒');
});

test('任务已删除时保留运行历史，仍可按任务 ID 查找', () => {
  const [row] = getRows({ runs: [run], agents: [], schedules: [] });
  assert.equal(row.id, run.id);
  assert.equal(row.schedule, undefined);
  assert.equal(row.agent, undefined);
  assert.ok(matchRun(row, { scheduleId: 'job' }));
  assert.ok(!matchRun(row, { agentId: 'dev' }));
  assert.ok(matchRun(row, { agentId: 'unlinked:' }));
});

test('日期筛选包含首尾两天，已结束筛选与智能体和任务条件同时生效', () => {
  const row = {
    ...run,
    schedule: { id: 'job', name: '巡检', agentId: 'dev', rule: '每小时', status: 'active' as const },
  };
  const filter = { from: '2027-01-01', until: '2027-01-02', status: 'finished' as const, agentId: 'dev' };
  assert.ok(matchRun(row, filter));
  assert.ok(matchRun({ ...row, status: 'failed', startedAt: new Date(2027, 0, 2, 23).toISOString() }, filter));
  assert.ok(!matchRun(row, { ...filter, from: '2027-01-02' }));
  assert.ok(!matchRun(row, { ...filter, scheduleId: 'other' }));
  assert.ok(!matchRun({ ...row, status: 'running' }, filter));
  assert.ok(!matchRun({ ...row, status: 'skipped' }, filter));
});

test('演示数据的周趋势、今日指标和运行列表相符', () => {
  const now = new Date(2026, 11, 21, 10);
  const rows = getRows(createDemo(now));
  const days = dailyStats(rows, now, 7);
  assert.deepEqual(days.map(day => day.total), [62, 106, 80, 138, 91, 109, 148]);
  const today = days[6];
  assert.equal(today.failures, 4);
  assert.equal(today.success?.toFixed(1), '97.3');
  assert.equal(today.average?.toFixed(1), '24.0');
  assert.equal(today.runs.filter(row => row.status === 'running').length, 2);
  assert.ok(rows.every(row => row.agent && row.startedAt <= now.toISOString()));
});
