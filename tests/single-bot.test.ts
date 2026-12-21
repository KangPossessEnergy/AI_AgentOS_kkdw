/**
 * 离线模拟飞书事件，不使用真实凭据、Codex 或任何群聊接口。
 * @author Codex
 * @date 2026-12-21
 */
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { mkdtemp, readFile, rm } from 'node:fs/promises';

import type { RunCliOptions } from '../src/cli/runner.js';
import type { BotConfig } from '../src/core/bot-registry.js';
import { parseMentions } from '../src/im/message-parser.js';
import { SessionManager } from '../src/core/session-manager.js';
import { extractMessageText, type IncomingMessage } from '../src/im/lark.js';
import { BotActivity, type ActivitySnapshot } from '../src/core/bot-activity.js';
import { createSingleBotHandler, WorkspaceCodexAdapter } from '../src/app/single-bot.js';

const config: BotConfig = {
  id: 'developer1',
  appId: 'test',
  appSecret: 'test',
  defaultCliId: 'codex',
  role: '开发者',
  systemPrompt: '',
  workspaceDir: '/example/smart.clip',
  skills: [],
  collaborationMaxRounds: 16,
};
const mentions = parseMentions([
  { key: '@_user_1', name: '单任务开发者', id: { open_id: 'self' } },
]);
const rawContent = JSON.stringify({ text: '@_user_1 react基础是什么？' });
const first: IncomingMessage = {
  messageId: 'first',
  createdAt: '1001',
  senderType: 'user',
  senderOpenId: 'user',
  senderUnionId: '',
  chatId: 'chat',
  chatType: 'group',
  threadId: '',
  rootId: '',
  messageType: 'text',
  rawContent,
  mentions,
  text: extractMessageText('text', rawContent),
};

// 事件处理使用真实会话管理和参数解析，仅替换飞书请求及 Codex 执行。
function setup(activity?: BotActivity, emit?: (options: RunCliOptions) => void) {
  const sessions = new SessionManager();
  const executions: RunCliOptions[] = [];
  const replies: string[] = [];
  const updates: string[] = [];
  const handler = createSingleBotHandler({
    config,
    sessions,
    activity,
    startedAt: 1000,
    execute: async (options) => {
      executions.push(options);
      emit?.(options);
      return { sessionId: 'codex-thread', answer: '测试完成' };
    },
  });
  const bot = {
    getIdentity: async () => ({ openId: 'self', name: '单任务开发者' }),
    reply: async (_id: string, content: string) => {
      replies.push(content);
      return 'reply';
    },
    replyCard: async () => 'card',
    updateCard: async (_id: string, card: unknown) => {
      updates.push(JSON.stringify(card));
    },
  };
  const send = async (overrides: Partial<IncomingMessage> = {}): Promise<void> => {
    await handler({ ...first, ...overrides }, bot);
    await setImmediate();
  };
  return { bot, send, sessions, executions, replies, updates };
}

// 等写入队列清空后读取实际快照，确认页面拿到的数据与本机日志相符。
async function monitor(context: TestContext) {
  const root = await mkdtemp(join(tmpdir(), 'single-bot-'));
  context.after(() => rm(root, { recursive: true, force: true }));
  const file = join(root, 'activity.json');
  const activity = await BotActivity.open(file);
  const read = async (): Promise<ActivitySnapshot> => {
    await activity.flush();
    return JSON.parse(await readFile(file, 'utf8'));
  };
  return { activity, read };
}

test('新话题首条 @ 在配置的工作区执行，重复投递不会重复执行，后续追问复用会话', async () => {
  const { send, sessions, executions, updates } = setup();
  await send();
  await send();
  assert.equal(sessions.size, 1);
  assert.equal(executions.length, 1);
  assert.equal(executions[0].cwd, config.workspaceDir);
  assert.match(executions[0].prompt, /react基础是什么？/);
  assert.doesNotMatch(executions[0].prompt, /@_user_1/);
  assert.match(updates[0], /测试完成/);
  await send({ messageId: 'follow', rootId: 'first' });
  assert.equal(executions[1].sessionId, 'codex-thread');
});

test('不接收积压、其他机器人或没有明确 @ 的消息', async () => {
  const { send, sessions, executions, replies } = setup();
  await send({ createdAt: '999' });
  await send({ createdAt: undefined });
  await send({ senderType: 'app' });
  await send({ mentions: [] });
  await send({ mentions: [{ ...mentions[0], openId: 'other' }] });
  assert.equal(sessions.size, 0);
  assert.equal(executions.length, 0);
  assert.equal(replies.length, 0);
});

test('工作区变更清除旧 Codex 会话；单机器人模式不接受远程切目录或调度', async () => {
  const { send, sessions, executions, replies } = setup();
  const { session } = await sessions.resolve(first, 'codex', config.id, '/old');
  await sessions.transition(session.id, 'idle');
  await sessions.setCliSessionId(session.id, 'old-thread');
  await send();
  assert.equal(executions[0].sessionId, undefined);
  assert.equal(executions[0].cwd, config.workspaceDir);
  for (const command of ['/cd', '/cd /other', '/schedule run other', '/claude hello']) {
    await send({ messageId: command, text: '@_user_1 ' + command });
  }
  assert.ok(replies[0].includes(config.workspaceDir));
  assert.equal(executions.length, 1);
});

test('富文本话题兼容标题、段落和语言外层', async () => {
  const post = {
    title: 'React 基础',
    content: [
      [
        { tag: 'at', user_id: '@_user_1' },
        { tag: 'text', text: '是什么？' },
      ],
    ],
  };
  const { send, executions } = setup();
  for (const [i, data] of [post, { zh_cn: post }].entries()) {
    const text = extractMessageText('post', JSON.stringify(data));
    await send({ messageId: 'post-' + i, messageType: 'post', text });
    assert.match(executions[i].prompt, /React 基础\s+是什么？/);
  }
});

test('首轮和续问均限定工作区写入，不使用完整团队的免审批参数', () => {
  const adapter = new WorkspaceCodexAdapter();
  for (const args of [
    adapter.buildArgs('hello', 'argument'),
    adapter.buildResumeArgs('hello', 'thread', 'stdin'),
  ]) {
    assert.ok(args.includes('sandbox_mode="workspace-write"'));
    assert.ok(!args.some((arg) => /yolo|bypass|agent_os/.test(arg)));
  }
});

test('卡片发送失败时不执行 CLI，提示错误并释放话题', async () => {
  const sessions = new SessionManager({ createId: () => 'session' });
  let executed = false;
  const messages: string[] = [];
  const handler = createSingleBotHandler({
    config,
    sessions,
    startedAt: 1000,
    execute: async () => {
      executed = true;
      return { answer: '不应触发' };
    },
  });
  await handler(first, {
    getIdentity: async () => ({ openId: 'self', name: '单任务开发者' }),
    replyCard: async () => {
      throw new Error('卡片权限不足');
    },
    updateCard: async () => assert.fail('没有卡片可更新'),
    reply: async (_id, text) => {
      messages.push(text);
      return 'message';
    },
  });
  await setImmediate();
  assert.equal(executed, false);
  assert.match(messages[0], /未启动 Codex/);
  assert.equal(sessions.get('session')?.status, 'idle');
});

test('运行记录串联收到消息、公开进度和飞书回传，展示脱敏命令，过滤原始输出与无关参数', async (context) => {
  const { activity, read } = await monitor(context);
  const { send, updates } = setup(activity, ({ adapter, onEvent }) => {
    const command = {
      type: 'command_execution',
      id: 'internal-id',
      command: 'pnpm test --token private-command',
    };
    const agent = { type: 'agent_message', text: '正在核对', phase: 'commentary' };
    for (const event of [
      { type: 'thread.started', thread_id: 'internal-thread' },
      { type: 'item.started', item: command },
      {
        type: 'item.completed',
        item: { ...command, exit_code: 0, aggregated_output: 'private-output' },
      },
      { type: 'item.completed', item: agent },
      { type: 'item.completed', item: { ...agent, text: '测试完成', phase: 'final_answer' } },
    ]) {
      adapter.parseEvents(JSON.stringify(event)).forEach((item) => onEvent?.(item));
    }
    onEvent?.({
      type: 'tool_call',
      toolUseId: 'internal-id',
      toolName: 'example',
      input: { query: 'private-args' },
    });
  });
  await send();
  await send();
  const { runs } = await read();
  assert.equal(runs.length, 1);
  const [run] = runs;
  assert.equal(run.message, '@单任务开发者 react基础是什么？');
  assert.equal(run.source, 'live');
  assert.equal(run.status, 'succeeded');
  assert.equal(run.delivery, 'sent');
  assert.equal(run.reply, '测试完成');
  assert.match(updates[0], /测试完成/);
  assert.deepEqual(
    run.steps.map((step) => step.kind),
    [
      'received',
      'started',
      'notice',
      'tool_start',
      'tool_end',
      'progress',
      'generated',
      'delivered',
    ],
  );
  const tool = run.steps.find((step) => step.kind === 'tool_start');
  assert.equal(tool?.text, '运行命令');
  assert.equal(tool?.command, 'pnpm test --token [已隐藏]');
  assert.equal(tool?.exitCode, 0);
  assert.equal(tool?.outcome, 'succeeded');
  assert.equal(run.steps.filter((step) => step.command).length, 1);
  assert.equal(run.steps.find((step) => step.kind === 'progress')?.text, '正在核对');
  assert.doesNotMatch(JSON.stringify(run), /private-|internal-|codex-thread|当前工作区内处理任务/);
});

test('回传失败保留已生成的最终回复，不重发也不暴露异常原文', async (context) => {
  const { activity, read } = await monitor(context);
  const { send, bot } = setup(activity);
  const fail = context.mock.fn(async () => {
    throw new Error('private-error');
  });
  bot.updateCard = fail;
  await send();
  const [run] = (await read()).runs;
  assert.equal(fail.mock.callCount(), 1);
  assert.equal(run.reply, '测试完成');
  assert.equal(run.delivery, 'failed');
  assert.equal(run.status, 'failed');
  assert.equal(run.steps.at(-1)?.kind, 'error');
  assert.doesNotMatch(JSON.stringify(run), /private-error/);
});

test('只登记明确提及的命令，直接回复不产生 Codex 执行步骤', async (context) => {
  const { activity, read } = await monitor(context);
  const { send, executions, replies } = setup(activity);
  await send({ messageId: 'no-mention', mentions: [] });
  await send({ messageId: 'other', mentions: [{ ...mentions[0], openId: 'other' }] });
  await send({ messageId: 'cd', text: '@_user_1 /cd' });
  const { runs } = await read();
  assert.equal(runs.length, 1);
  assert.equal(executions.length, 0);
  assert.equal(runs[0].status, 'handled');
  assert.equal(runs[0].delivery, 'sent');
  assert.equal(runs[0].reply, replies[0]);
  assert.deepEqual(
    runs[0].steps.map((step) => step.kind),
    ['received', 'delivered'],
  );
});
