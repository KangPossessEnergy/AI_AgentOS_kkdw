/**
 * 用临时活动文件和未连接的响应验证快照、访问限制和 SSE 重连。
 * @author Codex
 * @date 2026-12-21
 */
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Socket } from 'node:net';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { test, type TestContext } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { IncomingMessage, ServerResponse } from 'node:http';
import { mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';

import { createLocalAccess } from './local';
import { createActivityReader } from './activity';
import { createActivityStream } from './activity-stream';
import type { ActivitySnapshot } from '../src/types/Activity';

const API = '/api/dashboard/developer1';
const HOST = '127.0.0.1:4173';
const AT = '2026-12-21T04:51:09.000Z';
const SNAPSHOT: ActivitySnapshot = {
  version: 1,
  connection: 'online',
  updatedAt: AT,
  runs: [
    {
      id: '426cbd89-e431-489b-907e-1c4034506521',
      source: 'live',
      receivedAt: AT,
      message: '问题\n\nevent: unavailable',
      toolCount: 2,
      cardDurationMs: 28100,
      totalTokens: 7101747,
      status: 'running',
      delivery: 'pending',
      steps: [{ at: AT, kind: 'started', text: '开始执行' }],
    },
  ],
};

// 使用独立的临时根目录，避免测试期间打开真实运行记录。
const makeRoot = async (context: TestContext): Promise<{ root: URL; file: URL }> => {
  const dir = await mkdtemp(join(tmpdir(), 'agent-os-activity-'));
  context.after(() => rm(dir, { recursive: true, force: true }));
  const root = pathToFileURL(`${dir}/`);
  const file = new URL('data/single/developer1/activity.json', root);
  await mkdir(new URL('.', file), { recursive: true });
  return { root, file };
};

// 只截获中间件输出，不启动监听端口。
const exchange = (
  context: TestContext,
  path: string,
): { request: IncomingMessage; response: ServerResponse; chunks: string[] } => {
  const request = new IncomingMessage(new Socket());
  Object.defineProperty(request.socket, 'remoteAddress', { value: '127.0.0.1' });
  request.headers = { host: HOST, origin: 'http://' + HOST, 'sec-fetch-site': 'same-origin' };
  request.url = path;
  request.method = 'GET';
  const response = new ServerResponse(request);
  const chunks: string[] = [];
  context.mock.method(response, 'write', (chunk: string) => {
    chunks.push(chunk);
    return true;
  });
  context.mock.method(response, 'end', (chunk: string) => {
    chunks.push(chunk);
    return response;
  });
  context.after(() => {
    response.emit('close');
  });
  return { request, response, chunks };
};

test('只读固定的活动文件，快照和实时事件都移除额外字段并转义换行', async (context) => {
  const { root, file } = await makeRoot(context);
  const run = SNAPSHOT.runs[0];
  await writeFile(
    file,
    JSON.stringify({
      ...SNAPSHOT,
      workspace: 'private',
      runs: [{ ...run, sender: 'secret', steps: [{ ...run.steps[0], command: 'private' }] }],
    }),
  );
  const access = createLocalAccess(root);
  const snapshot = exchange(context, API + '?file=../../.env');
  await access(snapshot.request, snapshot.response, assert.fail);
  assert.deepEqual(JSON.parse(snapshot.chunks[0]), SNAPSHOT);
  assert.equal(snapshot.response.getHeader('Cache-Control'), 'no-store');

  const stream = exchange(context, API + '/stream');
  await access(stream.request, stream.response, assert.fail);
  assert.match(String(stream.response.getHeader('Content-Type')), /^text\/event-stream/);
  assert.deepEqual(stream.chunks, [`data: ${snapshot.chunks[0]}\n\n`]);
});

test('确认、取消和历史回填可同帧送达，保留各自的回复及回传状态', async (context) => {
  const { root, file } = await makeRoot(context);
  const run = { ...SNAPSHOT.runs[0], finishedAt: AT, delivery: 'sent' as const };
  const snapshot: ActivitySnapshot = {
    ...SNAPSHOT,
    runs: [
      { ...run, status: 'waiting', reply: '请选择添加位置' },
      { ...run, id: '426cbd89-e431-489b-907e-1c4034506522', status: 'cancelled', reply: '任务已停止' },
      {
        ...run,
        id: '426cbd89-e431-489b-907e-1c4034506523',
        source: 'history',
        status: 'waiting',
        delivery: 'unknown',
        reply: '等待审批',
      },
    ],
  };
  await writeFile(file, JSON.stringify(snapshot));
  const access = createLocalAccess(root);
  const stream = exchange(context, API + '/stream');
  await access(stream.request, stream.response, assert.fail);
  assert.match(stream.chunks[0], /^data: /);
  assert.deepEqual(JSON.parse(stream.chunks[0].slice(6)), snapshot);
});

test('两个接口均拒绝跨站访问、非本机连接和写请求', async (context) => {
  const { root } = await makeRoot(context);
  const access = createLocalAccess(root);
  for (const url of [API, API + '/stream?fresh=1']) {
    const foreign = exchange(context, url);
    foreign.request.headers.origin = 'http://127.0.0.1:8000';
    foreign.response.setHeader('Access-Control-Allow-Origin', '*');
    await access(foreign.request, foreign.response, assert.fail);
    assert.equal(foreign.response.statusCode, 403);
    assert.equal(foreign.response.hasHeader('Access-Control-Allow-Origin'), false);

    const remote = exchange(context, url);
    remote.request.headers.host = 'external.example';
    await access(remote.request, remote.response, assert.fail);
    assert.equal(remote.response.statusCode, 403);

    const post = exchange(context, url);
    post.request.method = 'POST';
    await access(post.request, post.response, assert.fail);
    assert.equal(post.response.statusCode, 405);
    assert.equal(post.response.getHeader('Allow'), 'GET');
  }
});

test('空快照显示离线，过期和恢复按文件心跳判断且保留运行历史', async (context) => {
  const { root, file } = await makeRoot(context);
  const read = createActivityReader(root);
  const initial = await read();
  assert.equal(initial.connection, 'offline');
  assert.deepEqual(initial.runs, []);
  await writeFile(file, JSON.stringify(SNAPSHOT));
  assert.deepEqual(await read(), SNAPSHOT);
  const stale = new Date(Date.now() - 46000);
  await utimes(file, stale, stale);
  assert.deepEqual(await read(), { ...SNAPSHOT, connection: 'offline' });
  await utimes(file, new Date(), new Date());
  assert.deepEqual(await read(), SNAPSHOT);
});

test('损坏文件返回通用错误，不把 JSON 原文和路径回传给页面', async (context) => {
  const { root, file } = await makeRoot(context);
  const access = createLocalAccess(root);
  await writeFile(file, JSON.stringify({ ...SNAPSHOT, runs: [{ ...SNAPSHOT.runs[0], id: 'private' }] }));
  const { request, response, chunks } = exchange(context, API);
  await access(request, response, assert.fail);
  assert.equal(response.statusCode, 500);
  assert.doesNotMatch(chunks[0], /private|activity\.json/);
});

test('多标签页共用轮询，保活不重复发送历史；异常恢复、重连和关闭都正确处理', async (context) => {
  context.mock.timers.enable({ apis: ['setInterval'] });
  let current: ActivitySnapshot | undefined = SNAPSHOT;
  let count = 0;
  const subscribe = createActivityStream(async () => {
    count++;
    if (!current) throw new Error('private');
    return { ...current };
  });
  // 模拟下一轮文件检查，并等待读取完成后再核对事件。
  const tick = async (ms: number = 500): Promise<void> => {
    context.mock.timers.tick(ms);
    await setImmediate();
  };
  const first = exchange(context, API + '/stream');
  const second = exchange(context, API + '/stream');
  await Promise.all([subscribe(first.response), subscribe(second.response)]);
  assert.equal(count, 1);
  assert.deepEqual(second.chunks, first.chunks);
  await tick(15000);
  assert.deepEqual(first.chunks.slice(1), [': keep-alive\n\n']);

  first.response.emit('close');
  current = undefined;
  await tick();
  assert.equal(first.chunks.length, 2);
  assert.equal(second.chunks.at(-1), 'event: unavailable\ndata: {}\n\n');
  current = SNAPSHOT;
  await tick();
  assert.equal(second.chunks.at(-1), second.chunks[0]);
  current = { ...SNAPSHOT, connection: 'offline' };
  await tick();
  assert.match(second.chunks.at(-1)!, /"connection":"offline"/);

  second.response.emit('close');
  const before = count;
  await tick(30000);
  assert.equal(count, before);
  const reconnected = exchange(context, API + '/stream');
  await subscribe(reconnected.response);
  assert.deepEqual(reconnected.chunks, [second.chunks.at(-1)]);
});

test('工具步骤只保留命令、结果及允许展示的补丁，旧版客户端仍可读取原步骤', async (context) => {
  const { root, file } = await makeRoot(context);
  const step = {
    at: AT,
    kind: 'tool_start',
    text: '修改文件',
    outcome: 'succeeded',
    files: [
      { path: 'src/work.ts', kind: 'update', diff: '@@\n-old\n+new', internal: 'private-value' },
      { path: '.env', kind: 'update', hidden: true, diff: '+private-value' },
    ],
  };
  const command = {
    at: AT,
    kind: 'tool_start',
    text: '运行命令',
    command: 'git status',
    exitCode: 0,
    outcome: 'succeeded',
    output: 'private-value',
  };
  await writeFile(
    file,
    JSON.stringify({ ...SNAPSHOT, runs: [{ ...SNAPSHOT.runs[0], steps: [step, command] }] }),
  );
  const response = await createActivityReader(root)();
  const steps = response.runs[0].steps;
  assert.equal(steps[0].files?.[0].diff, '@@\n-old\n+new');
  assert.equal(steps[0].files?.[1].hidden, true);
  assert.equal(steps[1].command, 'git status');
  assert.equal(steps[1].exitCode, 0);
  assert.doesNotMatch(JSON.stringify(response), /private-value/);
});
