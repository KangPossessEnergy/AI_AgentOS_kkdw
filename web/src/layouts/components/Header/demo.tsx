/**
 * 顶栏在本地刷新期间的展示示例。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';

import Header from './index';
import type { HeaderProps } from './types';

/**
 * 在原顶栏位置预览刷新中的只读空间，沿用宿主的侧栏开关和弹窗回调。
 * @param props - 布局提供的顶栏参数。
 * @returns 刷新按钮不可重复点击的顶栏。
 */
const HeaderDemo: React.FC<HeaderProps> = props => (
  <Header {...props} workspace={{ ...props.workspace, source: 'local', isDemo: false, loading: true }} />
);

export default HeaderDemo;
