/**
 * 在临时仓库中验证配置写回、用户选定的文件和同源访问限制。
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
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';

import { createLocalAccess } from './local';

const HOST = '127.0.0.1:4173';
const READ = '/api/dashboard/bot-config';
const SAVE = '/api/bot-config/save';
const OPEN_FILE = '/api/bot-config/open-file';
const SAVE_FILE = '/api/bot-config/save-file';
const SOURCE = `{
  "teamLeader": "dev",
  "extra": 9007199254740993123,
  "bots": [
    {
      "id": "dev", "defaultCli": "codex", "workspace": ".",
      "role": "开发工程师，内部说明", "systemPrompt": "原提示词",
      "appIdEnv": "ID_ENV", "appSecretEnv": "SECRET_ENV", "skills": ["a", "b"]
    },
    { "id": "qa", "defaultCli": "claude", "role": "测试工程师", "enabled": false }
  ]
}
`.replaceAll('\n', '\r\n');

// 断言原文版本，换行、私有字段和大整数都应参与冲突检查。
const versionOf = (text: string): string => createHash('sha256').update(text).digest('hex');

const VERSION = versionOf(SOURCE);
const CHANGES = [{ id: 'dev', workspace: './config' }];

// 打开与保存手选文件都应返回原文件名和更新后的版本，不应包含本机路径或凭据。
interface SelectedResult {
  selected: { token: string; name: string; version: string; bots: { role: string; systemPrompt?: string }[] };
}

// 手动选择器始终来自测试，不能弹出真实系统对话框。
interface Fixture {
  repository: string;
  other: string;
  request: (
    url: string,
    payload?: unknown,
    prepare?: (req: IncomingMessage) => void,
  ) => Promise<{
    status: number;
    body: unknown;
  }>;
}

/** 让两个同名文件从相同版本开始，以便发现保存时误用默认路径的问题。 */
const setup = async (context: TestContext, cancel = false): Promise<Fixture> => {
  const dir = await mkdtemp(join(tmpdir(), 'agent-os-bot-save-'));
  context.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, 'config'));
  const repository = join(dir, 'config', 'bots.json');
  const other = join(dir, 'bots.json');
  await Promise.all([writeFile(repository, SOURCE), writeFile(other, SOURCE)]);
  const access = createLocalAccess(pathToFileURL(dir + '/'), undefined, async () => (cancel ? null : other));

  // 给同一中间件发送完整的 JSON 请求体，模拟同一看板内多个标签页保存。
  const request: Fixture['request'] = async (url, payload, prepare) => {
    const req = new IncomingMessage(new Socket());
    Object.defineProperty(req.socket, 'remoteAddress', { value: '127.0.0.1' });
    req.method = payload === undefined ? 'GET' : 'POST';
    req.url = url;
    req.headers = { host: HOST, origin: 'http://' + HOST, 'sec-fetch-site': 'same-origin' };
    if (payload !== undefined) {
      const bytes = Buffer.from(JSON.stringify(payload));
      req.headers['content-type'] = 'application/json';
      req.headers['content-length'] = String(bytes.length);
      req.headers['x-agent-os-config'] = 'bot';
      req.push(bytes);
    }
    req.push(null);
    prepare?.(req);
    const res = new ServerResponse(req);
    let body: unknown;
    context.mock.method(res, 'end', (chunk: string) => {
      body = JSON.parse(chunk);
      return res;
    });
    await access(req, res, assert.fail);
    return { status: res.statusCode, body };
  };
  return { repository, other, request };
};

test('默认保存按 Bot 标识局部写回，保留原文和私有字段，回执与重新读取一致', async (context) => {
  const { repository, other, request } = await setup(context);
  const changes = [{ id: 'qa', defaultCli: 'codex' }, ...CHANGES];
  const result = await request(SAVE, { version: VERSION, changes });
  const expected = SOURCE.replace('"claude"', '"codex"').replace('"."', '"./config"');
  assert.equal(result.status, 200);
  assert.equal(await readFile(repository, 'utf8'), expected);
  assert.equal(await readFile(other, 'utf8'), SOURCE);
  assert.deepEqual(result.body, {
    version: versionOf(expected),
    bots: [
      { id: 'dev', role: '开发工程师', workspace: './config', defaultCli: 'codex' },
      { id: 'qa', role: '测试工程师', enabled: false, defaultCli: 'codex' },
    ],
  });
  assert.deepEqual(await request(READ), result);
});

test('同版本的并发保存仅一次生效，磁盘上未展示字段的修改也会触发冲突', async (context) => {
  const { request, repository } = await setup(context);
  const first = { version: VERSION, changes: CHANGES };
  const second = { version: VERSION, changes: [{ id: 'dev', defaultCli: 'claude' }] };
  const results = await Promise.all([request(SAVE, first), request(SAVE, second)]);
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409]);
  const expected =
    results[0].status === 200 ? SOURCE.replace('"."', '"./config"') : SOURCE.replace('"codex"', '"claude"');
  assert.equal(await readFile(repository, 'utf8'), expected);
  const external = SOURCE.replace('原提示词', '外部修改');
  await writeFile(repository, external);
  assert.equal((await request(SAVE, first)).status, 409);
  assert.equal(await readFile(repository, 'utf8'), external);
});

test('手选文件只允许使用本次选择获得的令牌，角色和提示词不会写入默认配置', async (context) => {
  const { repository, other, request } = await setup(context);
  const opened = await request(OPEN_FILE, {});
  assert.equal(opened.status, 200);
  const { selected } = opened.body as SelectedResult;
  assert.ok(selected.token);
  assert.equal(selected.name, 'bots.json');
  assert.equal(selected.version, VERSION);
  assert.equal(selected.bots[0].role, '开发工程师，内部说明');
  assert.equal(selected.bots[0].systemPrompt, '原提示词');
  assert.doesNotMatch(JSON.stringify(selected), /SECRET_ENV|ID_ENV|agent-os-bot-save-/);

  const changes = [{ id: 'dev', role: '新角色', systemPrompt: '新提示词' }];
  const payload = { token: selected.token, version: selected.version, changes };
  // 另一份服务实例不应认可此前的文件授权。
  const second = await setup(context);
  assert.equal((await second.request(SAVE_FILE, payload)).status, 403);
  assert.equal(await readFile(second.other, 'utf8'), SOURCE);
  assert.equal((await request(SAVE_FILE, { ...payload, path: repository })).status, 400);
  assert.equal(await readFile(other, 'utf8'), SOURCE);
  const saved = await request(SAVE_FILE, payload);
  assert.equal(saved.status, 200);
  const expected = SOURCE.replace('开发工程师，内部说明', '新角色').replace('原提示词', '新提示词');
  const updated = (saved.body as SelectedResult).selected;
  assert.equal(updated.version, versionOf(expected));
  assert.equal(updated.token, selected.token);
  assert.equal(updated.bots[0].role, '新角色');
  assert.equal(updated.bots[0].systemPrompt, '新提示词');
  assert.doesNotMatch(JSON.stringify(updated), /SECRET_ENV|ID_ENV|agent-os-bot-save-/);
  assert.equal((await request(SAVE_FILE, payload)).status, 409);
  assert.equal(await readFile(other, 'utf8'), expected);
  assert.equal(await readFile(repository, 'utf8'), SOURCE);
});

test('取消选择不会生成令牌，请求不能指定文件路径或扩展允许修改的字段', async (context) => {
  const { repository, other, request } = await setup(context, true);
  assert.deepEqual(await request(OPEN_FILE, {}), { status: 200, body: { selected: null } });
  const payload = { version: VERSION, changes: CHANGES };
  assert.equal((await request(SAVE + '?path=bots.json', payload)).status, 400);
  assert.equal((await request(OPEN_FILE, { path: other })).status, 400);
  assert.equal((await request(SAVE, { ...payload, path: other })).status, 400);
  for (const extra of [
    { role: '其他角色' },
    { systemPrompt: '替换' },
    { enabled: false },
    { appSecretEnv: 'OTHER' },
  ]) {
    const changes = [{ ...CHANGES[0], ...extra }];
    assert.equal((await request(SAVE, { version: VERSION, changes })).status, 400);
  }
  assert.equal(await readFile(repository, 'utf8'), SOURCE);
  assert.equal(await readFile(other, 'utf8'), SOURCE);
});

test('写入和打开文件都必须提供本机同源标识及专用请求头', async (context) => {
  const { repository, other, request } = await setup(context);
  const { selected } = (await request(OPEN_FILE, {})).body as SelectedResult;
  const payload = { token: selected.token, version: VERSION, changes: CHANGES };
  for (const route of [SAVE, OPEN_FILE, SAVE_FILE]) assert.equal((await request(route)).status, 405);
  assert.equal((await request(READ, payload)).status, 405);
  const denied = [
    { origin: undefined },
    { origin: 'http://127.0.0.1:3000' },
    { 'sec-fetch-site': 'cross-site' },
    { 'x-agent-os-config': undefined },
    { 'x-agent-os-config': 'other' },
  ];
  for (const headers of denied) {
    const prepare = (req: IncomingMessage): void => {
      Object.assign(req.headers, headers);
    };
    assert.equal((await request(OPEN_FILE, {}, prepare)).status, 403);
    assert.equal((await request(SAVE, { version: VERSION, changes: CHANGES }, prepare)).status, 403);
    assert.equal((await request(SAVE_FILE, payload, prepare)).status, 403);
  }
  const wrongType = await request(SAVE, { version: VERSION, changes: CHANGES }, (req) => {
    req.headers['content-type'] = 'text/plain';
  });
  assert.equal(wrongType.status, 415);
  assert.equal(await readFile(repository, 'utf8'), SOURCE);
  assert.equal(await readFile(other, 'utf8'), SOURCE);
});
