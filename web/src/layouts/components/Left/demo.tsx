/**
 * 团队中没有智能体时的侧栏示例。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';

import Left from './index';
import type { LeftProps } from './types';

/**
 * 在 Umi 布局内预览空团队，保留路由导航和设置入口。
 * @param props - 布局提供的工作区上下文、菜单引用和操作。
 * @returns 不显示成员快捷入口的侧栏。
 */
const LeftDemo: React.FC<LeftProps> = ({ context, ...props }) => {
  const { workspace } = context;
  const data = { ...workspace.data, agents: [] };
  const emptyTeam = { ...context, running: new Set<string>(), workspace: { ...workspace, data } };

  return <Left {...props} context={emptyTeam} />;
};

export default LeftDemo;
