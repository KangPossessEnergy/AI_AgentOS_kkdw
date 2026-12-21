/**
 * 离线演示看板保持同步但机器人未连接的场景。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useState } from 'react';

import Connection from './index';
import { DEMO_RUN } from '../demo-data';

/** 点击刷新按钮切换模拟的飞书连接，对看板订阅状态没有影响。 */
const ConnectionDemo: React.FC = () => {
  const [online, setOnline] = useState(false); // 初始展示机器人离线
  return (
    <Connection
      stream="live"
      refresh={() => setOnline((value) => !value)}
      snapshot={{
        version: 1,
        connection: online ? 'online' : 'offline',
        updatedAt: DEMO_RUN.receivedAt,
        runs: [DEMO_RUN],
      }}
    />
  );
};

export default ConnectionDemo;
