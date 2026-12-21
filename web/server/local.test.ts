/**
 * 使用未连接的套接字与临时 JSON 文件验证访问限制和字段过滤。
 * @author Codex
 * @date 2026-12-21
 */
import { test } from 'node:test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Socket } from 'node:net';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { IncomingMessage, ServerResponse } from 'node:http';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';

import { isLocalRequest, loadLocalData, localAccess } from './local';

test('仅接受回环地址发起的本机同源请求', () => {
  // 只有 Host 和 Origin 一致仍不足以放行，还需确认实际连接来自回环地址。
  const request = new IncomingMessage(new Socket());
  const host = '127.0.0.1:5173';
  request.headers = { host, origin: `http://${host}`, 'sec-fetch-site': 'same-origin' };
  assert.equal(isLocalRequest(request), false);
  Object.defineProperty(request.socket, 'remoteAddress', { value: '127.0.0.1' });
  assert.equal(isLocalRequest(request), true);
  request.headers = { host, origin: 'http://127.0.0.1:3000' };
  assert.equal(isLocalRequest(request), false);
  request.headers = { host, 'sec-fetch-site': 'same-site' };
  assert.equal(isLocalRequest(request), false);
  request.headers = { host: 'localhost.example.net' };
  assert.equal(isLocalRequest(request), false);
});

test('Umi 和预览共用本机访问检查，页面可直达，数据只支持同源 GET', async () => {
  const request = new IncomingMessage(new Socket());
  Object.defineProperties(request.socket, {
    remoteAddress: { value: '127.0.0.1' },
    localPort: { value: 4173 },
  });
  request.headers = { host: '127.0.0.1:4173', 'sec-fetch-site': 'none' };
  request.url = '/history';
  request.method = 'GET';
  let passed = false;
  await localAccess(request, new ServerResponse(request), () => { passed = true; });
  assert.ok(passed);

  // 直接打开页面与读取同源数据的检查不同，查询参数也不能绕过检查。
  request.url = '/api/dashboard/local?fresh=1';
  const denied = new ServerResponse(request);
  await localAccess(request, denied, assert.fail);
  assert.equal(denied.statusCode, 403);
  assert.equal(denied.getHeader('Cache-Control'), 'no-store');

  request.headers['sec-fetch-site'] = 'same-origin';
  request.method = 'POST';
  const readOnly = new ServerResponse(request);
  await localAccess(request, readOnly, assert.fail);
  assert.equal(readOnly.statusCode, 405);
  assert.equal(readOnly.getHeader('Allow'), 'GET');

  request.headers.host = 'localhost:5173';
  assert.equal(isLocalRequest(request), false);
});

test('本地记录只输出看板字段，不包含提示词、路径、凭据和原始错误', async context => {
  const dir = await mkdtemp(join(tmpdir(), 'agent-os-dashboard-'));
  const root = pathToFileURL(`${dir}/`);
  context.after(() => rm(dir, { force: true, recursive: true }));

  // 测试样本只写入本次临时目录，不接触工作区中的实际配置。
  const save = async (name: string, value: unknown): Promise<void> =>
    writeFile(new URL(name, root), JSON.stringify(value));
  await mkdir(new URL('config', root));
  await mkdir(new URL('data', root));
  const bot = {
    id: 'developer', role: '你是开发工程师，负责内部项目', defaultCli: 'codex',
    workspace: '/private/path', systemPrompt: 'private', appSecretEnv: 'secret',
  };
  await save('config/bots.example.json', { bots: [bot] });
  assert.deepEqual(await loadLocalData(root), {
    agents: [{ id: 'developer', name: '开发工程师', engine: 'Codex' }],
    schedules: [],
    runs: [],
  });
  await save('config/bots.json', { bots: [{ ...bot, enabled: false }, { ...bot, id: 'dev' }] });
  await save('data/schedules.json', [{
    id: 'job', targetBotId: 'dev', prompt: '日志巡检 /private/path', status: 'active',
    chatId: 'internal', creatorOpenId: 'internal', rule: { kind: 'interval', everyMs: 60000 },
  }]);
  const run = { id: 'run', scheduleId: 'job', startedAt: '2026-08-01T11:00:00Z', status: 'failed' };
  await save('data/schedule-runs.json', [{ ...run, error: 'secret', taskId: 'private' }]);
  assert.deepEqual(await loadLocalData(root), {
    agents: [{ id: 'dev', name: '开发工程师', engine: 'Codex' }],
    schedules: [{ id: 'job', name: '服务端日志巡检', agentId: 'dev', rule: '每 1 分钟', status: 'active' }],
    runs: [run],
  });
  // 文件存在但内容不合法时应报错，避免把坏数据当成空记录。
  await save('data/schedule-runs.json', null);
  await assert.rejects(loadLocalData(root));
});
