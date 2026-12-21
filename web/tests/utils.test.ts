/**
 * 共享工具的日期边界、账号缓存和联调权限回归测试。
 * @author Codex
 * @date 2026-12-21
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { emitter } from '../src/utils/mitt';
import * as storage from '../src/utils/local-storage';
import { readHistoryQuery } from '../src/utils/history-query';
import { integrationAccess } from '../src/utils/integration-access';
import { beijingToday, formatClipTime, getUrlParams, guid, isCalendarDate } from '../src/utils';

test('查询参数保留编码的等号、空值和同名参数的最后一个值', () => {
  assert.deepEqual(getUrlParams('?q=first&q=a%3Db%2Bc&empty&name=今日+任务'), {
    q: 'a=b+c', empty: '', name: '今日 任务',
  });
  assert.match(guid(), /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/);
});

test('按北京时间跨日，历史筛选拒绝会自动进位的日期', context => {
  context.mock.method(Date, 'now', () => Date.parse('2028-02-28T16:00:00Z'));
  assert.equal(beijingToday(), '2028-02-29');
  assert.equal(isCalendarDate('2028-02-29'), true);
  const { filter } = readHistoryQuery(new URLSearchParams('from=2027-02-29&until=2028-02-30'));
  assert.equal(filter.from, undefined);
  assert.equal(filter.until, undefined);
  assert.equal(formatClipTime(61.8), '01:01');
  for (const value of [null, -1, Infinity, NaN]) assert.equal(formatClipTime(value), '—');
});

test('清除角色保留用户信息，清除账号保留看板偏好', context => {
  const items = new Map<string, string>();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  context.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => items.set(key, value),
      removeItem: (key: string) => items.delete(key),
    },
  });

  const key = 'agent-os.dashboard.favorites';
  storage.writeJSON(key, ['demo']);
  storage.setUserInfo({ name: 'KK' });
  storage.setUserRole('viewer');
  storage.setToken('sample');
  storage.clearUserRole();
  assert.equal(storage.getUserRole(), null);
  assert.deepEqual(storage.getUserInfo(), { name: 'KK' });
  storage.setUserRole('viewer');
  storage.clearAll();
  assert.deepEqual([...items.keys()], [key]);
  assert.deepEqual(storage.readJSON(key, []), ['demo']);
  items.set(key, 'invalid JSON');
  assert.deepEqual(storage.readJSON(key, []), []);
});

test('联调权限默认只读，缺项提示不包含原始配置值', () => {
  const session = { displayName: 'KK', contextId: 'one', canCreate: true };
  const state = { mode: 'local-integration', readOnly: false, missingConfig: [] };
  assert.equal(integrationAccess(session, {}).notice?.label, '本地只读');
  assert.equal(integrationAccess({ ...session, canCreate: false }, state).notice?.label, '账号只读');
  const result = integrationAccess(session, { ...state, missingConfig: ['AGENT_OS_PORT', 'AGENT_OS_KEY=sample'] });
  assert.match(result.notice!.reason, /AGENT_OS_PORT/);
  assert.doesNotMatch(result.notice!.reason, /sample/);
  assert.equal(result.contextId, undefined);
  assert.deepEqual(integrationAccess(session, state), { contextId: 'one' });
});

test('取消订阅后事件不重复派发', () => {
  const events: unknown[] = [];
  // 用同一个函数引用订阅和解绑，避免误删其他监听。
  const listener = (value: unknown): void => { events.push(value); };
  emitter.on('test', listener);
  emitter.emit('test', 1);
  emitter.off('test', listener);
  emitter.emit('test', 2);
  assert.deepEqual(events, [1]);
});
