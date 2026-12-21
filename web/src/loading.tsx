/**
 * 路由和弹窗异步加载期间的等待反馈。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { Spin } from 'antd';
import { LoadingOutlined } from '@ant-design/icons';

/** 快速切换时不闪烁，等待超过 180 毫秒才显示遮罩。 */
const Loading: React.FC = () => (
  <Spin fullscreen delay={180} indicator={<LoadingOutlined aria-label="加载中" spin />} />
);

export default Loading;
