import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createCardActionHandler } from '../src/app/card-action-handler.js';
import type { CollaborationService } from '../src/app/collaboration-service.js';
import type { AppRuntime } from '../src/app/runtime.js';
import {
  ClarificationFlowStore,
  findClarificationRequest,
  formatClarificationAnswers,
  formatClarificationMessage,
  type DeveloperContinuation,
} from '../src/core/clarification.js';
import { SessionManager } from '../src/core/session-manager.js';
import type { CardAction } from '../src/im/lark.js';

async function setup() {
  const sessions = new SessionManager();
  const { session } = await sessions.resolve(
    { messageId: 'msg', chatId: 'chat', threadId: 'thread', rootId: '' },
    'codex',
    'developer1',
  );
  await sessions.setCliSessionId(session.id, 'cli');
  await sessions.transition(session.id, 'idle');
  const clarificationFlows = new ClarificationFlowStore();
  const runtime = {
    sessions,
    clarificationFlows,
    activeRuns: new Map(),
    botRuntimes: new Map([['developer1', { bot: {} }]]),
  } as AppRuntime;
  const handle = createCardActionHandler({
    runtime,
    config: {
      id: 'developer1',
      skills: [],
      appId: '',
      appSecret: '',
      role: '开发',
      defaultCliId: 'codex',
      systemPrompt: '',
      workspaceDir: session.workspaceDir,
      collaborationMaxRounds: 1,
    },
    collaborationService: {} as CollaborationService,
    defaultProductDeliveryMode: 'local',
  });
  const resumes: DeveloperContinuation[] = [];
  const request = findClarificationRequest([
    {
      toolName: 'request_clarification',
      input: {
        questions: [
          {
            id: 'where',
            prompt: '在哪里添加？',
            options: [
              { id: 'a', label: '页面标题' },
              { id: 'b', label: '仓库说明' },
            ],
            recommendedOptionId: 'a',
          },
        ],
      },
    },
  ]);
  assert.ok(request);
  const flow = clarificationFlows.create({
    taskId: 'task',
    botId: 'developer1',
    sessionId: session.id,
    ownerOpenId: 'owner',
    originalMessageId: 'msg',
    cardMessageId: 'card',
    replyInThread: true,
    request,
    developerTask: {
      cliSessionId: 'cli',
      workspaceDir: session.workspaceDir,
      resume: async (next) => {
        resumes.push(next);
      },
    },
  });
  const action: CardAction = {
    operatorOpenId: 'owner',
    operatorUnionId: '',
    messageId: 'card',
    value: {
      action: 'answer_clarification',
      flowToken: flow.token,
      questionId: 'where',
      optionId: 'b',
    },
    formValue: {},
  };
  return { sessions, runtime, flow, resumes, handle, action };
}

test('开发澄清收到本人选择后仅恢复一次原会话，并保留取消和审批语义', async () => {
  const { runtime, flow, resumes, handle, action } = await setup();
  assert.equal(resumes.length, 0);
  const [first, duplicate] = await Promise.all([handle(action), handle(action)]);
  assert.equal(first?.toast?.type, 'success');
  assert.doesNotMatch(JSON.stringify(first?.card), /产品说明/);
  assert.notEqual(duplicate?.toast?.type, 'success');
  assert.equal(resumes.length, 1);
  const [next] = resumes;
  assert.equal(next.session.cliSessionId, 'cli');
  assert.equal(next.session.status, 'active');
  assert.equal(runtime.activeRuns.get(flow.sessionId)?.controller, next.run);
  assert.equal(runtime.clarificationFlows.get(flow.token), undefined);
  assert.match(formatClarificationAnswers(next.flow), /用户回答：仓库说明/);
  assert.match(formatClarificationAnswers(next.flow), /原开发任务.*审批/);
  assert.doesNotMatch(formatClarificationAnswers(next.flow), /产品结论/);
});

test('越权、旧卡、忙碌和已切换的 CLI 都不能消耗答案', async () => {
  const { sessions, flow, resumes, handle, action } = await setup();
  assert.equal((await handle({ ...action, operatorOpenId: 'other' }))?.toast?.type, 'warning');
  assert.equal((await handle({ ...action, messageId: 'old' }))?.toast?.type, 'error');
  await sessions.transition(flow.sessionId, 'active');
  assert.equal((await handle(action))?.toast?.type, 'warning');
  await sessions.transition(flow.sessionId, 'idle');
  await sessions.setCliSessionId(flow.sessionId, 'other');
  assert.equal((await handle(action))?.toast?.type, 'error');
  assert.equal(flow.currentIndex, 0);
  assert.equal(resumes.length, 0);
});

test('文字补充保留原开发任务，普通需求澄清仍按产品流程处理', async () => {
  const { flow } = await setup();
  assert.match(formatClarificationMessage(flow, '在页尾'), /在页尾[\s\S]*原开发任务/);
  const product = { ...flow, developerTask: undefined };
  assert.match(formatClarificationMessage(product, '在页尾'), /需求结论/);
  assert.match(formatClarificationAnswers(product), /产品结论/);
});
