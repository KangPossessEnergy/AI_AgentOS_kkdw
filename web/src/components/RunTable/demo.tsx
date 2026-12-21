/**
 * 仅使用内存样本演示打开运行详情，不依赖工作空间和本地接口。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useState } from 'react';

import RunTable from './RunTable';
import { Modal } from '@/components';
import type { RunRow } from '@/types/Dashboard';

const AGENT = { id: 'demo-agent', name: '开发工程师', engine: 'Codex' };
const ROW: RunRow = {
  id: 'demo-run',
  scheduleId: 'demo-task',
  startedAt: '2026-12-21T01:00:00Z',
  completedAt: '2026-12-21T01:00:15Z',
  status: 'succeeded',
  agent: AGENT,
  schedule: { id: 'demo-task', name: '服务端日志巡检', agentId: AGENT.id, rule: '每 30 分钟', status: 'active' },
};

/**
 * 点击行或使用键盘激活任务名，查看回调收到的运行编号。
 *
 * @returns 一条示例记录和对应的详情弹窗。
 */
const RunTableDemo: React.FC = () => {
  const [selected, setSelected] = useState<RunRow | null>(null); // 未选择记录时不挂载详情弹窗

  return (
    <>
      <RunTable agents={[AGENT]} rows={[ROW]} open={setSelected} />
      {selected && (
        <Modal title="运行详情" close={() => setSelected(null)}>运行 ID {selected.id}</Modal>
      )}
    </>
  );
};

export default RunTableDemo;
