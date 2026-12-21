/**
 * 验证运行记录链接的还原及错误参数处理。
 * @author Codex
 * @date 2026-12-21
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { historyQuery, readHistoryQuery } from '../src/utils/history-query';

test('记录筛选条件与页码可以从地址栏恢复', () => {
  const filter = {
    agentId: 'unlinked:', scheduleId: 'test-2', status: 'finished' as const,
    from: '2026-08-31', until: '2026-09-01',
  };
  const params = historyQuery(filter, 2);
  assert.equal(params.get('page'), '3');
  assert.deepEqual(readHistoryQuery(new URLSearchParams(params.toString())), { filter, page: 2 });
  assert.equal(historyQuery({}).toString(), '');
});

test('无效页码、状态和日期不会阻止展示默认记录', () => {
  const result = readHistoryQuery(new URLSearchParams('page=-1&status=test&from=abc'));
  assert.equal(result.page, 0);
  assert.equal(result.filter.status, undefined);
  assert.equal(result.filter.from, undefined);
});
