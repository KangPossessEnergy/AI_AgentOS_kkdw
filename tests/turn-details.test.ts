/** 用临时会话校验实时操作归并和补丁回填，绝不执行样本中的字符串。 */
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdir, mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';

import { CodexAdapter } from '../src/cli/codex-adapter.js';
import { BotActivity, type ActivitySnapshot } from '../src/core/bot-activity.js';
import { recordedTurns, mergeTurnDetails } from '../src/core/turn-details.js';

const sessionId = '01957f1e-c77b-7529-88c4-a32928a76148';
const turnId = '01957f1e-c77b-7529-88c4-a32928a76149';
const promptPrefix = '测试机器人\n\n';
const workspaceDir = '/example/workspace';

async function fixture(context: TestContext) {
  const root = await mkdtemp(join(tmpdir(), 'operation-'));
  context.after(() => rm(root, { recursive: true, force: true }));
  const file = join(root, 'activity.json');
  const store = await BotActivity.open(file, [], workspaceDir);
  const trace = store.receive('@机器人 更新说明');
  trace.started();
  const cli = new CodexAdapter();
  const emit = (type: string, item: object): void => {
    cli.parseEvents(JSON.stringify({ type, item })).forEach(trace.onEvent);
  };
  const read = async (writer = store) => {
    await writer.flush();
    const snapshot: ActivitySnapshot = JSON.parse(await readFile(file, 'utf8'));
    return snapshot.runs[0];
  };
  return { root, file, store, trace, emit, read };
}

test('并行命令按工具编号归并，保留长命令和非零退出码，不采集原始输出', async (context) => {
  const { emit, read } = await fixture(context);
  const a = { id: 'a', type: 'command_execution', command: 'echo ' + '正文'.repeat(55) };
  const b = { id: 'b', type: 'command_execution', command: 'git status' };
  emit('item.started', a);
  emit('item.started', b);
  assert.deepEqual(
    (await read()).steps.filter((s) => s.command).map((s) => s.outcome),
    ['running', 'running'],
  );
  emit('item.completed', { ...b, exit_code: 0 });
  emit('item.completed', { ...a, exit_code: 7, aggregated_output: 'raw-data' });
  const row = await read();
  assert.deepEqual(
    row.steps.filter((s) => s.command).map((s) => [s.command, s.outcome, s.exitCode]),
    [
      [a.command, 'failed', 7],
      [b.command, 'succeeded', 0],
    ],
  );
  assert.doesNotMatch(JSON.stringify(row), /raw-data/);
});

test('单独完成的多文件事件留存增删、移动和补丁，敏感文件与工作区外内容不落盘', async (context) => {
  const { file, trace, emit, read } = await fixture(context);
  emit('item.completed', {
    id: 'edit',
    type: 'file_change',
    changes: [
      {
        path: workspaceDir + '/src/one.ts',
        kind: 'update',
        unified_diff: '@@ -1 +1 @@\n-old\n+new',
      },
      { path: 'src/old.ts', kind: { type: 'update', move_path: 'src/new.ts' } },
      { path: '.env', kind: 'add', diff: '+sensitive-value' },
      { path: '../outside', kind: 'delete', diff: '-outside-value' },
    ],
  });
  trace.finish('succeeded', 'sent', '完成');
  const row = await read();
  const files = row.steps.at(-2)?.files;
  assert.equal(files?.length, 4);
  assert.equal(files?.[0].path, 'src/one.ts');
  assert.equal(files?.[0].diff, '@@ -1 +1 @@\n-old\n+new');
  assert.equal(files?.[1].previousPath, 'src/old.ts');
  assert.equal(files?.[1].path, 'src/new.ts');
  assert.ok(files?.[2].hidden && files[3].hidden);
  assert.doesNotMatch(JSON.stringify(row), /sensitive-value|outside-value/);
  assert.deepEqual(await read(await BotActivity.open(file, [], workspaceDir)), row);
});

test('实时流只有路径时，只从当前工作区、会话和本次任务的工具回执补齐文件补丁', async (context) => {
  const { root, trace, emit, read, store } = await fixture(context);
  const dir = join(
    root,
    'sessions',
    new Date(parseInt(sessionId.replaceAll('-', '').slice(0, 12), 16))
      .toISOString()
      .slice(0, 10)
      .replaceAll('-', '/'),
  );
  await mkdir(dir, { recursive: true });
  const at = new Date().toISOString();
  const line = (type: string, payload: object) => JSON.stringify({ timestamp: at, type, payload });
  const tool =
    'await tools.apply_patch(' +
    JSON.stringify('*** Begin Patch\n*** Update File: README.md\n@@\n+hello\n*** End Patch') +
    ')';
  const lines = [
    line('session_meta', { id: sessionId, source: 'exec', cwd: workspaceDir }),
    line('event_msg', { type: 'task_started', turn_id: turnId }),
    line('response_item', {
      type: 'message',
      role: 'user',
      content: [{ type: 'input_text', text: promptPrefix + '更新说明' }],
    }),
    line('response_item', {
      type: 'custom_tool_call',
      name: 'exec',
      input: tool,
      call_id: 'action',
    }),
    line('response_item', {
      type: 'custom_tool_call_output',
      call_id: 'action',
      output: [{ text: 'Script completed\nOutput:\nprivate-output' }],
    }),
    line('event_msg', { type: 'task_complete', turn_id: turnId, last_agent_message: '完成' }),
  ];
  await writeFile(
    join(dir, 'rollout-2025-03-10T00-00-00-' + sessionId + '.jsonl'),
    lines.join('\n'),
  );
  const options = { workspaceDir, sessionId, promptPrefix, sessionRoot: join(root, 'sessions') };
  const turns = await recordedTurns(options);
  assert.equal(turns.length, 1);
  assert.equal((await recordedTurns({ ...options, workspaceDir: '/unrelated' })).length, 0);
  assert.doesNotMatch(JSON.stringify(turns), /private-output/);
  const edit = {
    id: 'edit',
    type: 'file_change',
    changes: [{ path: workspaceDir + '/README.md', kind: 'update' }],
  };
  emit('item.started', edit);
  emit('item.completed', edit);
  trace.generated('完成');
  const before = await read();
  assert.equal(mergeTurnDetails(before, turns, '另一个任务'), false);
  assert.equal(mergeTurnDetails(before, [...turns, ...turns]), false);
  const home = process.env.CODEX_HOME;
  process.env.CODEX_HOME = root;
  try {
    await trace.completePatches(sessionId, promptPrefix, '更新说明');
  } finally {
    if (home === undefined) delete process.env.CODEX_HOME;
    else process.env.CODEX_HOME = home;
  }
  trace.finish('succeeded', 'sent', '已发送');
  const row = await read();
  assert.equal(row.id, before.id);
  assert.equal(row.steps.filter((s) => s.files).length, 1);
  assert.equal(row.steps.find((s) => s.files)?.files?.[0].diff, '@@\n+hello');
  assert.equal(await store.restoreDetails(turns), 0);
});
