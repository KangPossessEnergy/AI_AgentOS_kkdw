/**
 * 单任务开发者的飞书消息与 Codex 实时进度。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { Spin } from 'antd';

import styles from './index.less';
import { Empty } from '@/components';
import RunFeed from './components/RunFeed';
import RunDetail from './components/RunDetail';
import Connection from './components/Connection';
import { useRunFeed } from './hooks/use-run-feed';
import { useActivity } from '@/hooks/use-activity';

/**
 * 查看 developer1 本地记录，演示空间的定时任务不参与本页统计。
 * @returns 连接状态与可跟随最新消息的执行详情。
 */
const Activity: React.FC = () => {
  const { snapshot, stream, refresh } = useActivity();
  const feed = useRunFeed(snapshot?.runs);
  const live = stream === 'live' && snapshot?.connection === 'online';

  const empty = stream === 'error' ? '无法读取本地记录，请刷新重试。' : '等待本地记录…';
  const prompt = live ? '等待新的飞书消息' : '暂无本地运行记录';

  return (
    <div className={styles.page}>
      <Connection snapshot={snapshot} stream={stream} refresh={refresh} />
      {snapshot?.runs.length ? (
        <div className={styles.columns}>
          <RunFeed {...feed} />
          {feed.selected ? (
            <RunDetail key={feed.selected.id} run={feed.selected} live={live} />
          ) : (
            <div className={`panel ${styles.empty}`}>
              <Empty>调整筛选条件后查看记录</Empty>
            </div>
          )}
        </div>
      ) : (
        <div className={`panel ${styles.empty}`} role="status">
          {snapshot ? (
            <Empty>{prompt}</Empty>
          ) : (
            <Spin spinning={stream === 'connecting'}>
              <Empty>{empty}</Empty>
            </Spin>
          )}
        </div>
      )}
    </div>
  );
};

export default Activity;
