import React, { lazy } from 'react';

import { RunDetail } from './RunDetail';
import { TaskDetail } from './TaskDetail';
import { AgentDetail } from './AgentDetail';
import { AlertsDialog } from './AlertsDialog';
import { SearchDialog } from './SearchDialog';
import { SettingsDialog } from './SettingsDialog';
import type { DialogProps, Panel } from './types';

// 搜索、设置和详情无需下载任务编辑依赖。
const TaskEditor = lazy(() => import('./TaskEditor').then(({ TaskEditor }) => ({ default: TaskEditor })));

// 工作空间弹窗入口，每次只挂载当前请求的面板。
const Dialogs: React.FC<DialogProps> = ({ workspace, panel, open, close, history, settings }) => {
  const { data, alerts, isDemo, save } = workspace;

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
        <TaskEditor
          agents={data.agents}
          task={panel.task}
          agentId={panel.agentId}
          close={close}
          save={task => {
            save(task);
            open({ type: 'task', task });
          }}
        />
      );
  }
};

export { Dialogs };
export type { Panel };
export default Dialogs;
