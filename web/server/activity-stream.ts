/**
 * 单任务开发者的本机 SSE 推送。所有标签页共用文件检查和序列化结果。
 * @author Codex
 * @date 2026-12-21
 */
import type { ServerResponse } from 'node:http';

import type { ActivitySnapshot } from '../src/types/Activity';

const POLL_MS = 500;
const KEEPALIVE_MS = 15_000;
// 失败时仅通知页面暂不可用，避免把文件路径和未校验的原始内容放进错误响应。
const UNAVAILABLE = 'event: unavailable\ndata: {}\n\n';

// 每个连接只记住上一次送达的快照，写缓冲区满时跳过本轮，下次就绪后补发最新内容。
type Subscribers = Map<ServerResponse, string>;

/**
 * 仅在文件变化或首次订阅时序列化。只有心跳变化时保留连接，不重复传输整份历史。
 * @param read - 所有订阅者共享的快照读取方法。
 * @param subscribers - 当前服务仍在线的 SSE 响应。
 * @returns 同时最多运行一次的刷新函数。
 */
const createRefresh = (
  read: () => Promise<ActivitySnapshot>,
  subscribers: Subscribers,
): (() => Promise<void>) => {
  let latest: ActivitySnapshot | undefined;
  let frame = '';
  let pending: Promise<void> | undefined;

  // 一次刷新对应一份完整快照。断线重连或从错误恢复时不依赖浏览器的事件游标。
  const refresh = async (): Promise<void> => {
    try {
      const snapshot = await read();
      if (latest !== snapshot) frame = `data: ${JSON.stringify(snapshot)}\n\n`;
      latest = snapshot;
    } catch {
      latest = undefined;
      frame = UNAVAILABLE;
    }
    for (const [response, previous] of subscribers) {
      if (frame === previous || response.writableNeedDrain || response.destroyed) continue;
      response.write(frame);
      subscribers.set(response, frame);
    }
  };

  return () => {
    pending ??= refresh().finally(() => {
      pending = undefined;
    });
    return pending;
  };
};

/**
 * 接入一个新标签页时立即发当前状态，最后一个标签页关闭后停止轮询和保活。
 * @param read - 本机文件的读取入口，不包含任何飞书请求。
 * @returns 只接受已通过同源检查的 GET 响应的订阅方法。
 */
export const createActivityStream = (
  read: () => Promise<ActivitySnapshot>,
): ((response: ServerResponse) => Promise<void>) => {
  const subscribers: Subscribers = new Map();
  const refresh = createRefresh(read, subscribers);
  let poll: NodeJS.Timeout;
  let keepalive: NodeJS.Timeout;

  return async (response: ServerResponse): Promise<void> => {
    response.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    response.setHeader('Cache-Control', 'no-store, no-transform');
    response.setHeader('X-Accel-Buffering', 'no');
    response.flushHeaders();

    if (!subscribers.size) {
      poll = setInterval(refresh, POLL_MS);
      keepalive = setInterval(() => {
        // 注释帧维持空闲连接，不触发浏览器的 message 回调。
        for (const client of subscribers.keys()) {
          if (!client.writableNeedDrain && !client.destroyed) client.write(': keep-alive\n\n');
        }
      }, KEEPALIVE_MS);
    }
    subscribers.set(response, '');
    // 监听响应关闭而非请求结束，GET 请求读完时浏览器仍在等待后续事件。
    const disconnect = (): void => {
      if (!subscribers.delete(response) || subscribers.size) return;
      clearInterval(poll);
      clearInterval(keepalive);
    };
    response.once('error', disconnect);
    response.once('close', disconnect);
    await refresh();
  };
};
