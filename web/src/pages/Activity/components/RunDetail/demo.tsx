/**
 * 使用离线数据演示同一条消息中的命令、文件差异和最终答复。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';

import RunDetail from './index';
import { DEMO_RUN } from '../demo-data';
import type { ActivityRun } from '@/types/Activity';

const EXAMPLE: ActivityRun = {
  ...DEMO_RUN,
  message: '更新示例标题并检查前端。',
  reply: '已更新标题，前端构建通过。',
  steps: [
    ...DEMO_RUN.steps.slice(0, 2),
    {
      at: '2026-12-21T04:51:02.000Z',
      kind: 'tool_start',
      text: '修改文件',
      outcome: 'succeeded',
      files: [
        {
          path: 'src/title.ts',
          kind: 'update',
          diff: '@@ -1 +1 @@\n-export const title = "示例";\n+export const title = "看板";',
        },
      ],
    },
    {
      at: '2026-12-21T04:51:03.000Z',
      kind: 'tool_start',
      text: '运行命令',
      command: 'pnpm dashboard:build',
      outcome: 'succeeded',
      exitCode: 0,
    },
    ...DEMO_RUN.steps.slice(3),
  ],
};

/** 演示切换操作类别、收起补丁和复制命令，不执行样例中的命令。 */
const RunDetailDemo: React.FC = () => <RunDetail run={EXAMPLE} live={false} />;

export default RunDetailDemo;
