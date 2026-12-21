/**
 * developer1 的连接状态和最新更新时间。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { Radio, RefreshCw, WifiOff } from 'lucide-react';

import styles from './index.less';
import { Avatar } from '@/components';
import { localTime } from '@/utils/dashboard';
import type { ConnectionProps } from './types';

const BOT_STATUS = {
  online: '飞书已连接',
  connecting: '飞书连接中',
  reconnecting: '飞书重连中',
  offline: '机器人离线',
} as const;

const STREAM_STATUS = {
  live: '实时同步',
  connecting: '正在连接看板',
  reconnecting: '正在重连看板',
  error: '同步失败',
} as const;

/**
 * 区分飞书长连接和浏览器数据流，避免断线后继续把旧快照标记为实时状态。
 * @param props - 最近快照、看板同步状态和手动刷新入口。
 * @returns 单任务开发者的身份、连接指示和更新时间。
 */
const Connection: React.FC<ConnectionProps> = ({ snapshot, stream, refresh }) => {
  const connected = stream === 'live';
  const isOnline = connected && snapshot?.connection === 'online';
  const Icon = connected ? Radio : WifiOff;
  const botState = snapshot && connected ? BOT_STATUS[snapshot.connection] : '飞书状态未知';
  return (
    <header className={`panel ${styles.header}`}>
      <Avatar index={0} size={46} />
      <div className={styles.agent}>
        <div>
          <h1>单任务开发者</h1>
          <span className={`status ${isOnline ? 'active' : ''}`} role="status">
            {botState}
          </span>
        </div>
        <p>developer1 · Codex · 本地记录</p>
      </div>
      <div className={styles.stream} role="status">
        <span data-live={connected}>
          <Icon size={15} />
          {STREAM_STATUS[stream]}
        </span>
        {snapshot && <time dateTime={snapshot.updatedAt}>更新于 {localTime(snapshot.updatedAt)}</time>}
      </div>
      <button type="button" title="刷新记录" aria-label="刷新记录" className="icon-button" onClick={refresh}>
        <RefreshCw size={17} />
      </button>
    </header>
  );
};

export default Connection;
