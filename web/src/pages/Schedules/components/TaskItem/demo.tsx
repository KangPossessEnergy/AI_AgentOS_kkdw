/**
 * 离线演示收藏和查看任务详情两个独立操作。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useState } from 'react';

import TaskItem from './index';
import { Modal } from '@/components';
import type { Schedule } from '@/types/Dashboard';

const AGENT = { id: 'demo-agent', name: '开发工程师', engine: 'Codex' };
const TASK: Schedule = {
  id: 'demo-task', name: '服务端日志巡检', agentId: AGENT.id, rule: '每 30 分钟', status: 'active',
};

/**
 * 点击星标切换收藏，点击任务打开详情，关闭弹窗后保留当前收藏状态。
 *
 * @returns 一条可收藏的示例任务和对应的详情弹窗。
 */
const TaskItemDemo: React.FC = () => {
  const [saved, setSaved] = useState(false); // 收藏仅在本次示例中生效
  const [selected, setSelected] = useState<Schedule | null>(null); // 关闭弹窗时清除选中任务

  return (
    <>
      <TaskItem task={TASK} agents={[AGENT]} saved={saved} toggle={() => setSaved(value => !value)} open={setSelected} />
      {selected && (
        <Modal title="任务详情" close={() => setSelected(null)}>{selected.name} · {selected.rule}</Modal>
      )}
    </>
  );
};

export default TaskItemDemo;
