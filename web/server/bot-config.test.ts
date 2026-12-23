/**
 * 用临时仓库和内存响应验证 Bot 配置的只读访问、版本和字段过滤。
 * @author Codex
 * @date 2026-12-23
 */
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Socket } from 'node:net';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { test, type TestContext } from 'node:test';
import { IncomingMessage, ServerResponse } from 'node:http';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';

import { createLocalAccess } from './local';

const API = '/api/dashboard/bot-config';
const HOST = '127.0.0.1:4173';
const CONFIG = {
  teamLeader: 'dev',
  bots: [
    {
      id: 'dev',
      role: '你是开发工程师，负责内部项目',
      defaultCli: 'codex',
      workspace: '/本机/代码 仓库',
      appIdEnv: 'APP_ID',
      appSecretEnv: 'APP_SECRET',
      systemPrompt: '内部提示词',
      skills: ['private'],
    },
    { id: 'qa', role: 'private /home/test', defaultCli: 'claude', enabled: false },
  ],
};

// 每个测试都有独立的仓库，禁止从启动目录读取真实文件。
const makeRoot = async (context: TestContext): Promise<URL> => {
  const dir = await mkdtemp(join(tmpdir(), 'agent-os-bot-config-'));
  context.after(() => rm(dir, { recursive: true, force: true }));
  const root = pathToFileURL(`${dir}/`);
  await mkdir(new URL('config/', root));
  return root;
};

// 同一组请求共用中间件，便于验证外部修改配置后再读取的结果。
const request = async (
  context: TestContext,
  access: ReturnType<typeof createLocalAccess>,
  prepare?: (req: IncomingMessage) => void,
): Promise<{ response: ServerResponse; body: unknown }> => {
  const req = new IncomingMessage(new Socket());
  Object.defineProperty(req.socket, 'remoteAddress', { value: '127.0.0.1', configurable: true });
  req.method = 'GET';
  req.url = API;
  req.headers = { host: HOST, origin: 'http://' + HOST, 'sec-fetch-site': 'same-origin' };
  prepare?.(req);
  const response = new ServerResponse(req);
  let body: unknown;
  context.mock.method(response, 'end', (chunk: string) => {
    body = JSON.parse(chunk);
    return response;
  });
  await access(req, response, assert.fail);
  return { response, body };
};

test('配置页包含停用成员和缺省工作区，过滤原始角色、提示词与凭据，版本随原文变化', async (context) => {
  const root = await makeRoot(context);
  const access = createLocalAccess(root);
  const bots = [
    { id: 'dev', role: '开发工程师', defaultCli: 'codex', workspace: '/本机/代码 仓库' },
    { id: 'qa', role: 'qa', defaultCli: 'claude', enabled: false },
  ];
  const text = JSON.stringify(CONFIG);
  for (const content of [text, text + '\r\n', text.replace('内部提示词', '其他内容')]) {
    await writeFile(new URL('config/bots.json', root), content);
    const { response, body } = await request(context, access);
    assert.equal(response.statusCode, 200);
    assert.equal(response.getHeader('Cache-Control'), 'no-store');
    assert.equal(response.getHeader('Cross-Origin-Resource-Policy'), 'same-origin');
    assert.deepEqual(body, { version: createHash('sha256').update(content).digest('hex'), bots });
  }

  // 工作台仍然只收到已启用的成员摘要。
  const dashboard = await request(context, access, (req) => {
    req.url = '/api/dashboard/local';
  });
  assert.deepEqual(dashboard.body, {
    agents: [{ id: 'dev', name: '开发工程师', engine: 'Codex' }],
    schedules: [],
    runs: [],
  });
});

test('正式配置缺失时不回退示例，配置损坏或标识重复时只返回通用错误', async (context) => {
  const root = await makeRoot(context);
  const access = createLocalAccess(root);
  await writeFile(new URL('config/bots.example.json', root), JSON.stringify(CONFIG));
  const missing = await request(context, access);
  assert.equal(missing.response.statusCode, 404);
  assert.deepEqual(missing.body, { error: '当前仓库没有 Bot 配置文件' });

  const duplicate = JSON.stringify({ bots: [CONFIG.bots[0], CONFIG.bots[0]] });
  for (const content of [
    '{"private":invalid}',
    '{"bots":[]}',
    duplicate,
    '\ufeff' + JSON.stringify(CONFIG),
  ]) {
    await writeFile(new URL('config/bots.json', root), content);
    const { response, body } = await request(context, access);
    assert.equal(response.statusCode, 500);
    assert.deepEqual(body, { error: '无法读取 Bot 配置，请检查文件格式' });
  }
});

test('配置接口拒绝查询参数、跨站访问、非本机连接和写请求', async (context) => {
  const access = createLocalAccess(await makeRoot(context));
  for (const query of ['?', '?file=other.json', '?path=../other']) {
    const { response } = await request(context, access, (req) => {
      req.url = API + query;
    });
    assert.equal(response.statusCode, 400);
  }
  const foreign = await request(context, access, (req) => {
    req.headers.origin = 'http://127.0.0.1:3000';
  });
  assert.equal(foreign.response.statusCode, 403);
  const remote = await request(context, access, (req) => {
    Object.defineProperty(req.socket, 'remoteAddress', { value: '192.0.2.1' });
  });
  assert.equal(remote.response.statusCode, 403);
  const write = await request(context, access, (req) => {
    req.method = 'PUT';
  });
  assert.equal(write.response.statusCode, 405);
  assert.equal(write.response.getHeader('Allow'), 'GET');
});
