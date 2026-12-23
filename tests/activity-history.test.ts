/**
 * 离线验证 Codex 记录的会话归属和可公开字段，测试只读取临时样本。
 * @author Codex
 * @date 2026-12-21
 */
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';

import { readSessionHistory } from '../src/core/activity-history.js';

const OPTIONS = {
  sessionId: 'demo',
  workspaceDir: '/example/project',
  promptPrefix: '测试角色\n\n提问：',
};
const META = { id: OPTIONS.sessionId, cwd: OPTIONS.workspaceDir, source: 'exec' };
const FIRST = '01957f1e-c77b-7529-88c4-a32928a76148';
const SECOND = '01957f1e-c77b-7529-88c4-a32928a76149';

// 每个样本使用独立目录，测试结束时自动清理。
const fixture = async (context: TestContext, lines: string[]): Promise<string> => {
  const root = await mkdtemp(join(tmpdir(), 'agent-os-history-'));
  context.after(() => rm(root, { recursive: true, force: true }));
  const path = join(root, 'history.jsonl');
  await writeFile(path, lines.join('\n'));
  return path;
};

// 让日志时间可预测，检查恢复顺序时无需依赖机器时区。
const row = (time: number, type: string, payload: object): string =>
  JSON.stringify({
    timestamp: new Date(time * 1000).toISOString(),
    type,
    payload,
  });
// 发起一轮 Codex 执行。
const start = (id: string, time: number = 1): string =>
  row(time, 'event_msg', { type: 'task_started', turn_id: id });
// 模拟用户输入，包含完整前缀时才是机器人任务。
const question = (text: string): string =>
  row(2, 'response_item', {
    type: 'message',
    role: 'user',
    content: [{ type: 'input_text', text }],
  });
// 使用轮次标识关联最终结果。
const complete = (id: string, answer: string): string =>
  row(6, 'event_msg', {
    type: 'task_complete',
    turn_id: id,
    last_agent_message: answer,
  });

const item = (value: object, overrides: object = {}): string =>
  row(5, 'event_msg', {
    type: 'item_completed',
    turn_id: FIRST,
    thread_id: OPTIONS.sessionId,
    item: value,
    ...overrides,
  });

// 旧版通过包装脚本及其回执重建操作，同一条命令在新版也会产生结构化事件。
const script = (input: string): string[] => [
  row(3, 'response_item', { type: 'custom_tool_call', name: 'exec', input, call_id: 'call' }),
  row(4, 'response_item', { type: 'custom_tool_call_output', call_id: 'call', output: '内部回执' }),
];

test('按完成事件编号去重，保留同一命令的多次执行、真实顺序和退出码', async (context) => {
  const command = {
    type: 'CommandExecution',
    id: 'long',
    command: ['git', 'status'],
    status: 'completed',
    exit_code: 0,
    aggregated_output: '内部输出',
  };
  const file = await fixture(context, [
    row(0, 'session_meta', META),
    start(FIRST),
    item({ ...command, id: 'early', command: '前置命令' }),
    question(OPTIONS.promptPrefix + '问题'),
    ...script('await tools.exec_command({cmd: "git status"})'),
    item(
      { ...command, id: 'short', command: ['/bin/zsh', '-lc', 'git status'], exit_code: 2 },
      { started_at_ms: 4000 },
    ),
    item(command, { started_at_ms: 3000 }),
    item(command),
    item({ ...command, id: 'wrong', command: '其他轮次' }, { turn_id: SECOND }),
    item({ ...command, id: 'wrong', command: '其他会话' }, { thread_id: 'another' }),
    item({ type: 'Reasoning', id: 'other', content: '内部推理' }),
    item({
      type: 'McpToolCall',
      id: 'mcp',
      status: 'failed',
      arguments: '内部参数',
      result: '内部回复',
    }),
    item({ type: 'WebSearch', id: 'search', query: '内部关键词' }),
    complete(FIRST, '完成'),
  ]);
  const [run] = await readSessionHistory(file, OPTIONS);
  const tools = run.steps.filter((s) => s.kind === 'tool_start');
  assert.deepEqual(
    tools.map((s) => [s.text, s.command, s.exitCode, s.outcome]),
    [
      ['运行命令', 'git status', 0, 'succeeded'],
      ['运行命令', 'git status', 2, 'failed'],
      ['调用外部工具', undefined, undefined, 'failed'],
      ['搜索资料', undefined, undefined, 'unknown'],
    ],
  );
  assert.equal(tools[0].at, new Date(3000).toISOString());
  assert.doesNotMatch(JSON.stringify(run), /内部|前置命令|其他轮次|其他会话/);
});

test('结构化文件改动仅补同路径缺失的补丁，保留旧版独有命令', async (context) => {
  const patch =
    '*** Begin Patch\n*** Update File: a.ts\n@@\n+补齐\n*** Update File: b.ts\n@@\n+旧补丁\n*** End Patch';
  const file = await fixture(context, [
    row(0, 'session_meta', META),
    start(FIRST),
    question(OPTIONS.promptPrefix + '问题'),
    ...script(
      'await tools.exec_command({cmd:"pwd"}); await tools.apply_patch(' +
        JSON.stringify(patch) +
        ')',
    ),
    item({
      type: 'FileChange',
      id: 'change',
      status: 'completed',
      changes: {
        [OPTIONS.workspaceDir + '/a.ts']: { type: 'update' },
        'b.ts': { type: 'update', unified_diff: '@@\n+新补丁' },
      },
      stdout: '内部输出',
      stderr: '内部错误',
    }),
    complete(FIRST, '完成'),
  ]);
  const [run] = await readSessionHistory(file, OPTIONS);
  const tools = run.steps.filter((s) => s.kind === 'tool_start');
  assert.equal(tools.length, 2);
  assert.equal(tools[0].command, 'pwd');
  assert.deepEqual(
    tools[1].files?.map((f) => f.diff),
    ['@@\n+补齐', '@@\n+新补丁'],
  );
  assert.doesNotMatch(JSON.stringify(run), /内部|旧补丁/);
});

test('同一路径改动次数不一致时不猜测补丁归属', async (context) => {
  const patch = '*** Begin Patch\n*** Update File: a.ts\n@@\n+未知归属\n*** End Patch';
  const change = { type: 'FileChange', changes: [{ path: 'a.ts', kind: 'update' }] };
  const file = await fixture(context, [
    row(0, 'session_meta', META),
    start(FIRST),
    question(OPTIONS.promptPrefix + '问题'),
    ...script('await tools.apply_patch(' + JSON.stringify(patch) + ')'),
    item({ ...change, id: 'first' }),
    item({ ...change, id: 'second' }),
    complete(FIRST, '完成'),
  ]);
  const [run] = await readSessionHistory(file, OPTIONS);
  assert.equal(run.steps.filter((s) => s.files).length, 2);
  assert.doesNotMatch(JSON.stringify(run), /未知归属/);
});

test('只恢复关联问题、公开进度和最终答复，飞书回传状态保持未知', async (context) => {
  const file = await fixture(context, [
    row(0, 'session_meta', META),
    start(FIRST),
    question('其他用户上下文'),
    question(OPTIONS.promptPrefix + '问题一'),
    row(3, 'response_item', { type: 'function_call', arguments: '内部调用参数' }),
    row(3, 'response_item', {
      type: 'message',
      role: 'assistant',
      phase: 'commentary',
      content: [
        { type: 'output_text', text: '正在核对' },
        { type: 'other', text: '内部信息' },
      ],
    }),
    row(4, 'response_item', {
      type: 'message',
      role: 'assistant',
      phase: 'final_answer',
      content: [{ type: 'output_text', text: '答复一' }],
    }),
    complete(FIRST, '答复一'),
    start(SECOND, 2),
    question(OPTIONS.promptPrefix + '问题二'),
    complete(SECOND, '答复二'),
  ]);
  const runs = await readSessionHistory(file, OPTIONS);
  assert.deepEqual(
    runs.map((run) => run.id),
    [SECOND, FIRST],
  );
  assert.equal(runs[0].reply, '答复二');
  const result = runs[1];
  assert.equal(result.message, '问题一');
  assert.equal(result.reply, '答复一');
  assert.equal(result.delivery, 'unknown');
  assert.equal(result.source, 'history');
  assert.equal(result.receivedAt, '1970-01-01T00:00:01.000Z');
  assert.equal(result.finishedAt, '1970-01-01T00:00:06.000Z');
  assert.deepEqual(
    result.steps.map((step) => step.kind),
    ['started', 'progress', 'generated'],
  );
  assert.equal(result.steps[1].text, '正在核对');
  assert.doesNotMatch(JSON.stringify(runs), /内部|其他用户|测试角色/);
});

test('会话标识、来源或工作目录不符时不导入，缺少任务前缀也拒绝', async (context) => {
  const lines = [start(FIRST), question(OPTIONS.promptPrefix + '问题'), complete(FIRST, '答复')];
  for (const override of [{ id: 'another' }, { source: 'desktop' }, { cwd: '/other' }]) {
    const file = await fixture(context, [
      row(0, 'session_meta', { ...META, ...override }),
      ...lines,
    ]);
    assert.deepEqual(await readSessionHistory(file, OPTIONS), []);
  }
  const file = await fixture(context, [row(0, 'session_meta', META), ...lines]);
  assert.deepEqual(await readSessionHistory(file, { ...OPTIONS, promptPrefix: '' }), []);
});

test('排除非任务输入、中断、损坏和轮次不匹配的记录', async (context) => {
  const input = question(OPTIONS.promptPrefix + '问题');
  const file = await fixture(context, [
    row(0, 'session_meta', META),
    start(FIRST),
    question('前文' + OPTIONS.promptPrefix + '问题'),
    complete(FIRST, '答复'),
    start(FIRST),
    input,
    complete(SECOND, '另一轮'),
    start(FIRST),
    input,
    row(3, 'event_msg', { type: 'turn_aborted' }),
    complete(FIRST, '答复'),
    start(FIRST),
    input,
    '{',
    complete(FIRST, '答复'),
    start(SECOND),
    input,
  ]);
  assert.deepEqual(await readSessionHistory(file, OPTIONS), []);
});
