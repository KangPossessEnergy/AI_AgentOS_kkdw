/**
 * 机器人和看板共用的运行记录类型。只导入声明，前端不依赖机器人进程。
 * @author Codex
 * @date 2026-12-21
 */
import type { ActivitySnapshot } from '../../../../shared/activity';

export type { ActivityFile, ActivityRun, ActivitySnapshot, ActivityStep } from '../../../../shared/activity';

// 看板连接与机器人的飞书连接分开表示，断流时可继续查看上次快照。
export interface ActivityFeed {
  snapshot: ActivitySnapshot | null;
  stream: 'connecting' | 'live' | 'reconnecting' | 'error';
  refresh: () => void; // 重新订阅，只读取当前快照，不重放消息
}
