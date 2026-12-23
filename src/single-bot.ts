/** 只启动指定 Codex 机器人，不启动其他机器人、定时任务和管理 API。 */
import { config as readEnv } from 'dotenv';
import { join, resolve } from 'node:path';

import { createSingleBotHandler } from './app/single-bot.js';
import { startDeveloperActivity } from './app/developer-activity.js';
import { loadSingleBot } from './core/bot-registry.js';
import { SessionManager } from './core/session-manager.js';
import { JsonSessionStore } from './core/session-store.js';
import { ensureWorkspaceDirectory } from './core/workspace.js';
import { startBot } from './im/lark.js';

const id = process.argv[2];
if (!id) throw new Error('请指定机器人 ID');

// 仅在启动器中使用机器人凭据，不把 .env 内容注入 Codex 子进程。
const env = { ...process.env };
readEnv({ processEnv: env, quiet: true });
const config = await loadSingleBot(resolve(env.BOTS_CONFIG ?? 'config/bots.json'), id, env);
if (config.defaultCliId !== 'codex') throw new Error('单机器人入口仅支持 Codex');
await ensureWorkspaceDirectory(config.workspaceDir);
const sessions = await SessionManager.open({
  store: new JsonSessionStore(join('data', 'single', config.id, 'sessions.json')),
});
const activity = await startDeveloperActivity(config, env);
console.log(`[Bot ${id}] 工作区：${config.workspaceDir}，仅响应新的用户 @，定时任务已隔离`);
const bot = startBot({
  botId: id,
  appId: config.appId,
  appSecret: config.appSecret,
  onConnection: activity?.connection,
  onMessage: createSingleBotHandler({ config, sessions, activity }),
});
const identity = await bot.getIdentity();
console.log(`[Bot ${id}] 飞书身份已确认 name=${identity.name}`);
