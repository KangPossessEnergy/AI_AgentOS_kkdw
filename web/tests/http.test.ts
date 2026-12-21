/**
 * 离线验证请求封装与本地看板的响应约定。
 * @author Codex
 * @date 2026-12-21
 */
import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';

import { client } from '../src/services/client';
import { del, get, post, put } from '../src/utils/http';
import { getLocalDashboard } from '../src/services/Dashboard';

// 仅替换传输层，保留 Axios 的参数、请求体转换与取消行为。
const mockResponses = (context: TestContext, ...responses: unknown[]): void => {
  const original = client.defaults.adapter;
  context.after(() => { client.defaults.adapter = original; });
  client.defaults.adapter = async config => {
    assert.ok(responses.length, '发出了预期外的请求');
    return { config, status: 200, statusText: 'OK', headers: {}, data: responses.shift() };
  };
};

test('查询参数、请求头和自定义业务成功码只对当前请求生效', async context => {
  mockResponses(context, { code: 'ok' }, { code: 200 }, { code: 'ok' });
  const query = await get('/tasks', { page: 2 }, { headers: { 'X-Request-Id': 'test' }, successCode: 'ok' });
  assert.equal(query.config.method, 'get');
  assert.deepEqual(query.config.params, { page: 2 });
  assert.equal(query.config.headers.get('X-Request-Id'), 'test');

  const created = await post('/tasks', { name: '日报' }, { timeout: 1234 });
  assert.equal(created.config.method, 'post');
  assert.equal(created.config.timeout, 1234);
  assert.equal(created.config.headers.has('X-Request-Id'), false);
  assert.deepEqual(JSON.parse(created.config.data), { name: '日报' });
  await assert.rejects(get('/tasks'));
});

test('修改与删除沿用业务成功码，HTTP 成功仍可报告业务失败', async context => {
  const failure = { code: 500, message: '任务不存在', data: { taskId: 1 } };
  mockResponses(context, { code: 200 }, { code: 200 }, failure);
  assert.equal((await put('/tasks/1', { enabled: false })).config.method, 'put');
  assert.equal((await del('/tasks/1')).config.method, 'delete');
  await assert.rejects(del('/tasks/1'), { data: failure });
});

test('本地看板兼容无业务码的数据，拒绝错误码、缺失数组与 HTML 页面', async context => {
  const data = { agents: [], schedules: [], runs: [] };
  mockResponses(context, data, data, { ...data, code: 500 }, { ...data, runs: null }, '<html></html>');
  const signal = new AbortController().signal;
  await assert.rejects(get('/ordinary'));
  assert.deepEqual(await getLocalDashboard(signal), data);
  await assert.rejects(getLocalDashboard(signal));
  await assert.rejects(getLocalDashboard(signal), /看板数据格式不正确/);
  await assert.rejects(getLocalDashboard(signal));
});

test('按原文读取保留长整数，已取消的看板请求不会到达传输层', async context => {
  const text = '{"id":9007199254740993}';
  mockResponses(context, text);
  assert.equal((await get('/raw', undefined, { responseType: 'text' })).data, text);
  await assert.rejects(getLocalDashboard(AbortSignal.abort()), { code: 'ERR_CANCELED' });
});
