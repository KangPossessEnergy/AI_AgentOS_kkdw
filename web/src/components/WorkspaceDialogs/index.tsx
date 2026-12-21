/**
 * 工作空间弹窗的唯一入口，按操作类型分发到具体面板。
 * @author Codex
 * @date 2026-12-21
 */
import React, { lazy } from 'react';

import RunDetail from './RunDetail';
import TaskDetail from './TaskDetail';
import AgentDetail from './AgentDetail';
import AlertsDialog from './AlertsDialog';
import SearchDialog from './SearchDialog';
import type { Schedule } from '@/types/Dashboard';
import type { DialogProps, Panel } from './types';

// 搜索、通知和详情无需加载 ProForm，表单首次打开时由外层 Suspense 接管等待状态。
const TaskEditor = lazy(() => import('./TaskEditor'));
const SettingsDialog = lazy(() => import('./SettingsDialog'));

/**
 * 只挂载当前面板。弹窗之间切换时丢弃未提交的输入，任务保存后回到详情。
 *
 * @param props - 当前面板、数据快照及布局提供的操作。
 * @returns 当前操作对应的弹窗。
 */
const Dialogs: React.FC<DialogProps> = ({ workspace, panel, open, close, history, settings }) => {
  const { data, alerts, isDemo, save } = workspace;

  // 使用刚提交的任务打开详情，避免读到本次渲染前的任务列表。
  const saveAndShow = (task: Schedule): void => {
    save(task);
    open({ type: 'task', task });
  };

  switch (panel.type) {
    case 'settings':
      return <SettingsDialog username={workspace.username} source={workspace.source} settings={settings} close={close} />;
    case 'search':
      return <SearchDialog data={data} open={open} close={close} />;
    case 'alerts':
      return <AlertsDialog alerts={alerts} open={open} close={close} />;
    case 'agent':
      return <AgentDetail agent={panel.agent} data={data} isDemo={isDemo} open={open} close={close} history={history} />;
    case 'run':
      return <RunDetail run={panel.run} open={open} close={close} />;
    case 'task':
      return <TaskDetail task={panel.task} workspace={workspace} open={open} close={close} history={history} />;
    case 'editor':
      return (
        <TaskEditor agents={data.agents} task={panel.task} agentId={panel.agentId} close={close} save={saveAndShow} />
      );
  }
};

export type { Panel };
export default Dialogs;
