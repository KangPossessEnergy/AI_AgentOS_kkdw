/**
 * 交互示例使用的离线数据，不标记真实消息或修改浏览器偏好。
 * @author Codex
 * @date 2026-12-21
 */
import type { ActivityRun } from '@/types/Activity';

export const DEMO_RUN: ActivityRun = {
  id: '60000000-0000-4000-8000-000000000001',
  receivedAt: '2026-12-21T04:51:00.000Z',
  finishedAt: '2026-12-21T04:51:12.000Z',
  status: 'succeeded',
  delivery: 'sent',
  source: 'live',
  message: '帮我看看前端构建是否正常。',
  reply: '前端构建通过。',
  steps: [
    { at: '2026-12-21T04:51:00.000Z', kind: 'received', text: '收到飞书消息' },
    { at: '2026-12-21T04:51:01.000Z', kind: 'started', text: 'Codex 开始执行' },
    { at: '2026-12-21T04:51:02.000Z', kind: 'tool_start', text: '运行命令' },
    { at: '2026-12-21T04:51:10.000Z', kind: 'tool_end', text: '运行命令完成' },
    { at: '2026-12-21T04:51:11.000Z', kind: 'generated', text: 'Codex 已生成回复' },
    { at: '2026-12-21T04:51:12.000Z', kind: 'delivered', text: '飞书已接收回复' },
  ],
};
