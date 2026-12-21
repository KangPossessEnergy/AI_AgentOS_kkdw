import React from 'react';
import { Spin } from 'antd';
import { LoadingOutlined } from '@ant-design/icons';

// Umi 路由与异步弹窗共用加载反馈
const Loading: React.FC = () => (
  <Spin fullscreen delay={180} indicator={<LoadingOutlined aria-label="加载中" spin />} />
);

export { Loading };
export default Loading;
