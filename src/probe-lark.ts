/**
 * 只检查指定机器人的配置、身份和 WebSocket 握手，不启动调度或处理消息。
 */
import 'dotenv/config';
import * as Lark from '@larksuiteoapi/node-sdk';
import { resolve } from 'node:path';

import { fetchBotIdentity } from './im/lark.js';
import { loadSingleBot } from './core/bot-registry.js';
import { ensureWorkspaceDirectory } from './core/workspace.js';

const path = resolve(process.env.BOTS_CONFIG ?? 'config/bots.json');
const id = process.argv[2] ?? 'developer1';
const target = await loadSingleBot(path, id, process.env);

await ensureWorkspaceDirectory(target.workspaceDir);
console.log(
  `[检查 ${id}] 工作区可用：${target.workspaceDir}，引擎：${target.defaultCliId}`,
);

const options = {
  appId: target.appId,
  appSecret: target.appSecret,
  loggerLevel: Lark.LoggerLevel.error,
  logger: { error() {}, warn() {}, info() {}, debug() {}, trace() {} },
};

// SDK 的 start() 返回时可能仍在请求连接地址，必须等到 onReady 才算通过。
async function checkHandshake(): Promise<void> {
  let ws: Lark.WSClient | undefined;
  let timeout: NodeJS.Timeout | undefined;
  try {
    await new Promise<void>((ready, reject) => {
      ws = new Lark.WSClient({
        ...options,
        autoReconnect: false,
        handshakeTimeoutMs: 10000,
        onReady: ready,
        onError: reject,
      });
      timeout = setTimeout(() => reject(new Error('握手超时')), 15000);
      ws.start({ eventDispatcher: new Lark.EventDispatcher({}) }).catch(reject);
    });
  } finally {
    clearTimeout(timeout);
    ws?.close({ force: true });
  }
}

let phase = '查询机器人身份';
try {
  const identity = await fetchBotIdentity(new Lark.Client(options));
  console.log(`[检查 ${id}] 飞书身份已确认：${identity.name}`);
  phase = '建立 WebSocket 长连接';
  await checkHandshake();
  console.log(
    `[检查 ${id}] WebSocket 握手成功，检查连接已关闭。未执行任务或发送消息。`,
  );
} catch (error) {
  // 不输出 SDK 请求对象，避免把凭据或临时连接地址写入日志。
  const code = (error as { code?: unknown }).code;
  const reason =
    typeof code === 'string' && /^[A-Z_]+$/.test(code)
      ? code
      : '请检查网络、凭据和飞书长连接配置';
  console.error(`[检查 ${id}] ${phase}失败：${reason}`);
  process.exitCode = 1;
}
