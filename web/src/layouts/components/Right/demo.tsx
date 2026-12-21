/**
 * 数据加载失败时的工作区示例。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';

import Right from './index';
import type { RightProps } from './types';

/**
 * 在 Umi 父路由中演示读取失败后的提示和设置入口，不发起额外请求。
 * @param props - 业务子路由使用的工作区上下文和设置回调。
 * @returns 带错误提示的路由内容区。
 */
const RightDemo: React.FC<RightProps> = ({ context, openSettings }) => {
  const workspace = { ...context.workspace, loading: false, error: '无法读取本地数据。' };
  return <Right context={{ ...context, workspace }} openSettings={openSettings} />;
};

export default RightDemo;
