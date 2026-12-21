/**
 * 同一个工作空间内的统计、运行列表和飞书实况共用一条 SSE 连接。
 * @author Codex
 * @date 2026-12-21
 */
import { useCallback, useEffect, useState } from 'react';

import { subscribeActivity } from '@/services/Activity';
import type { ActivityFeed, ActivitySnapshot } from '@/types/Activity';

/**
 * 仅在本地数据模式或用户主动进入飞书实况页时订阅，演示页面不读取真实消息。
 * @param enabled - 当前页面是否需要真实运行数据。
 * @returns 最新完整快照、订阅状态和手动重连入口。
 */
export const useActivityStream = (enabled: boolean): ActivityFeed => {
  const [snapshot, setSnapshot] = useState<ActivitySnapshot | null>(null); // 首帧到达前不展示模拟记录
  const [stream, setStream] = useState<ActivityFeed['stream']>('connecting'); // 浏览器到看板服务的连接
  const [attempt, setAttempt] = useState(0); // 手动刷新时替换连接
  // 只重新订阅，不调用飞书或 Codex。
  const refresh = useCallback((): void => setAttempt((value) => value + 1), []);

  // 切回演示、重连或卸载时关闭上一次连接，不让过期数据覆盖新快照。
  useEffect(() => {
    if (!enabled) {
      setSnapshot(null);
      return;
    }
    if (typeof EventSource === 'undefined') {
      setStream('error');
      return;
    }
    setStream('connecting');
    return subscribeActivity({
      receive: (value) => {
        setSnapshot(value);
        setStream('live');
      },
      status: setStream,
    });
  }, [enabled, attempt]);

  return { snapshot: enabled ? snapshot : null, stream, refresh };
};
