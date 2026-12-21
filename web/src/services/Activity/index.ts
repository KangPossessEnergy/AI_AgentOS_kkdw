/**
 * 单任务开发者的本机只读订阅。首帧包含所有保留记录，重连时无需拼接旧事件。
 * @author Codex
 * @date 2026-12-21
 */
import type { ActivityFeed, ActivitySnapshot } from '@/types/Activity';

// 同一时刻只有一个订阅向布局提交数据，异常只改变连接提示。
interface Subscription {
  receive: (snapshot: ActivitySnapshot) => void;
  status: (value: ActivityFeed['stream']) => void;
}

/**
 * 订阅同源快照。服务端校验每个字段，客户端拒绝格式错误或版本不兼容的响应。
 * @param callbacks - 快照与连接状态的接收方法。
 * @returns 停止自动重连并移除事件处理的方法。
 */
export const subscribeActivity = ({ receive, status }: Subscription): (() => void) => {
  const events = new EventSource('/api/dashboard/developer1/stream');
  // 读取失败时服务端保留连接，待文件恢复后继续推送完整快照。
  const unavailable = (): void => status('error');
  events.addEventListener('unavailable', unavailable);
  events.onmessage = (event) => {
    try {
      const snapshot: ActivitySnapshot = JSON.parse(event.data);
      if (snapshot?.version !== 1 || !Array.isArray(snapshot.runs)) return unavailable();
      receive(snapshot);
    } catch {
      unavailable();
    }
  };
  events.onerror = () => status(events.readyState === EventSource.CLOSED ? 'error' : 'reconnecting');
  return () => {
    events.onmessage = events.onerror = null;
    events.removeEventListener('unavailable', unavailable);
    events.close();
  };
};
