/**
 * 从全局搜索进入任务详情的工作区弹窗示例。
 * @author Codex
 * @date 2026-12-21
 */
import React, { Suspense, useState } from 'react';

import Dialogs from './index';
import Loading from '@/loading';
import type { DialogProps, Panel } from './types';

// 数据和保存逻辑由演示页面提供，示例本身只切换面板，不创建第二份工作区。
type DemoProps = Pick<DialogProps, 'workspace' | 'history' | 'settings'>;

/**
 * 以搜索为入口演示面板替换和关闭。
 *
 * @param props - 宿主提供的演示数据、历史跳转与设置提交回调。
 * @returns 一个搜索按钮和按需显示的弹窗。
 */
const WorkspaceDialogsDemo: React.FC<DemoProps> = ({ workspace, history, settings }) => {
  const [panel, setPanel] = useState<Panel | null>(null); // 打开示例前不挂载弹窗

  // 返回示例入口，允许再次从空白搜索词开始。
  const close = (): void => setPanel(null);

  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setPanel({ type: 'search' })}>全局搜索</button>
      {panel && (
        <Suspense fallback={<Loading />}>
          <Dialogs key={panel.type} panel={panel} workspace={workspace} open={setPanel} close={close}
            history={filter => { close(); history(filter); }}
            settings={(name, source) => { close(); settings(name, source); }} />
        </Suspense>
      )}
    </>
  );
};

export default WorkspaceDialogsDemo;
