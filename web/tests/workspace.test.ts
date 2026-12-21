/**
 * 通过内存中的 Axios 适配器验证工作空间的数据隔离和请求取消。
 * @author Codex
 * @date 2026-12-21
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, renderHook, waitFor } from '@testing-library/react';

import { installBrowser } from './browser';
import { client } from '../src/services/client';
import { useDashboard } from '../src/hooks/use-dashboard';
import { useLocalDashboard } from '../src/hooks/use-local-dashboard';

test('同一批操作保留各次收藏，改动不跨数据源且重开工作空间后仍然可见', async context => {
  installBrowser(context);
  const original = client.defaults.adapter;
  context.after(() => { client.defaults.adapter = original; });
  const data = { agents: [], schedules: [], runs: [] };
  client.defaults.adapter = async config => ({ data, status: 200, headers: {}, statusText: 'OK', config });

  const { result, unmount } = renderHook(useDashboard);
  const [first, second] = result.current.data.schedules;
  const before = result.current.rows.length;
  act(() => {
    result.current.toggle(first.id);
    result.current.toggle(second.id);
    result.current.simulate(first);
    result.current.save({ ...second, status: 'paused' });
    result.current.markRead();
  });
  assert.deepEqual(result.current.saved, [first.id, second.id]);
  assert.equal(result.current.rows.length, before + 1);
  assert.equal(result.current.unread, false);

  act(() => result.current.setSource('local'));
  await waitFor(() => assert.equal(result.current.loading, false));
  act(() => {
    result.current.save(first);
    result.current.simulate(first);
  });
  assert.deepEqual(result.current.data, data);
  assert.deepEqual(result.current.saved, []);

  act(() => result.current.setSource('demo'));
  unmount();
  const restored = renderHook(useDashboard).result;
  assert.deepEqual(restored.current.saved, [first.id, second.id]);
  assert.equal(restored.current.data.schedules[0].status, 'paused');
  assert.equal(restored.current.rows.length, before + 1);
});

test('刷新或切回演示模式时取消旧请求，后返回的结果不能覆盖新快照', async context => {
  installBrowser(context);
  const original = client.defaults.adapter;
  context.after(() => { client.defaults.adapter = original; });

  // 控制两个请求的返回顺序，避免使用真实接口或依赖网络时延。
  const pending: Array<() => void> = [];
  const signals: AbortSignal[] = [];
  client.defaults.adapter = config => new Promise(resolve => {
    const id = String(signals.length);
    signals.push(config.signal as AbortSignal);
    const data = { agents: [{ id, name: '测试', engine: 'Codex' }], schedules: [], runs: [] };
    pending.push(() => resolve({ config, status: 200, statusText: 'OK', headers: {}, data }));
  });

  const { result, rerender } = renderHook(
    ({ demo, time }) => useLocalDashboard(demo, time),
    { initialProps: { demo: false, time: new Date(0) } },
  );
  rerender({ demo: false, time: new Date(1) });
  assert.ok(signals[0].aborted);
  await act(async () => pending[1]());
  await act(async () => pending[0]());
  assert.equal(result.current.local.agents[0].id, '1');
  assert.equal(result.current.error, '');

  rerender({ demo: false, time: new Date(2) });
  rerender({ demo: true, time: new Date(2) });
  assert.ok(signals[2].aborted);
  assert.equal(result.current.loading, false);
  await act(async () => pending[2]());
  assert.equal(result.current.local.agents[0].id, '1');
});
