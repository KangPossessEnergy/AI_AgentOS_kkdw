import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getEventListeners } from 'node:events';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';

import { claudeAppToolArgs, codexAppToolArgs } from '../src/cli/app-tools.js';
import { CodexAdapter } from '../src/cli/codex-adapter.js';
import { runCli } from '../src/cli/runner.js';

test('从其他工作区直接加载开发版 MCP，保留全部工具', async (context) => {
  const cwd = await mkdtemp(join(tmpdir(), 'agent-os-mcp-'));
  context.after(() => rm(cwd, { recursive: true, force: true }));
  const { command, args } = JSON.parse(claudeAppToolArgs()[1]).mcpServers.agent_os;
  assert.equal(args[0], '--import');
  assert.ok(codexAppToolArgs().includes('mcp_servers.agent_os.args=' + JSON.stringify(args)));
  const requests = [
    {
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-03-26',
        capabilities: {},
        clientInfo: { name: 'test', version: '1' },
      },
    },
    { method: 'notifications/initialized' },
    { id: 2, method: 'tools/list', params: {} },
  ];
  const result = spawnSync(command, args, {
    cwd,
    env: { HOME: cwd, TMPDIR: cwd, TSX_DISABLE_CACHE: '1', PATH: process.env.PATH },
    input: requests.map((row) => JSON.stringify({ jsonrpc: '2.0', ...row }) + '\n').join(''),
    encoding: 'utf8',
    timeout: 10000,
  });
  assert.equal(result.status, 0, result.stderr);
  const tools = result.stdout
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
    .find((x) => x.id === 2)?.result?.tools;
  assert.deepEqual(tools.map((tool: { name: string }) => tool.name).sort(), [
    'dispatch_task',
    'request_approval',
    'request_clarification',
    'request_spec_approval',
    'schedule_manage',
  ]);
});

function fakeCli(code: number) {
  const adapter = new CodexAdapter();
  const rows = [
    { type: 'thread.started', thread_id: 'test-session' },
    { type: 'turn.started' },
    {
      type: 'item.completed',
      item: { type: 'agent_message', phase: 'final_answer', text: '最终答复' },
    },
    { type: 'turn.completed', usage: { input_tokens: 20, output_tokens: 2 } },
  ];
  const script =
    'console.log(' +
    JSON.stringify(rows.map((x) => JSON.stringify(x)).join('\n')) +
    '); setTimeout(()=>process.exitCode=' +
    code +
    ',30)';
  return {
    ...adapter,
    command: process.execPath,
    parseEvents: adapter.parseEvents.bind(adapter),
    buildCompactPlan: adapter.buildCompactPlan.bind(adapter),
    buildResumeArgs: adapter.buildResumeArgs.bind(adapter),
    buildArgs: () => ['-e', script],
  };
}

test('记录分段时间，完成事件后仍检查退出状态并释放取消监听', async (context) => {
  const logs: string[] = [];
  context.mock.method(console, 'log', (...args: unknown[]) => logs.push(args.join(' ')));
  const controller = new AbortController();
  const invoke = (code: number) =>
    runCli({
      adapter: fakeCli(code),
      prompt: '保密内容',
      cwd: process.cwd(),
      signal: controller.signal,
    });
  const result = await invoke(0);
  assert.equal(result.answer, '最终答复');
  assert.equal(result.stats?.totalTokens, 22);
  await assert.rejects(invoke(1), /状态码 1/);
  assert.equal(getEventListeners(controller.signal, 'abort').length, 0);
  assert.equal(logs.length, 2);
  for (const line of logs) {
    assert.doesNotMatch(line, /保密内容|最终答复|test-session/);
    const m = JSON.parse(line.slice(line.indexOf('{')));
    assert.ok(m.turnStart <= m.lastText && m.lastText <= m.turnEnd);
    assert.ok(m.turnEnd <= m.stdoutEnd && m.stdoutEnd <= m.close && m.exit <= m.close);
  }
});
