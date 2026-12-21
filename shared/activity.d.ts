/**
 * 单任务开发者的运行快照，供首次加载和实时事件共用。
 * @author Codex
 * @date 2026-12-21
 */

// 只保留该轮次报告的相对路径和补丁，不从整个工作区的 Git 状态推断归属。
export interface ActivityFile {
  path: string;
  kind: 'add' | 'update' | 'delete' | 'move' | 'unknown';
  previousPath?: string;
  diff?: string;
  truncated?: boolean;
  hidden?: boolean;
}

// 工具开始时展示操作内容，完成时将执行结果合并回同一步。
export interface ActivityStep {
  at: string; // UTC 时间，浏览器按本地时区展示
  kind:
    | 'received'
    | 'started'
    | 'tool_start'
    | 'tool_end'
    | 'progress'
    | 'generated'
    | 'delivered'
    | 'error'
    | 'notice';
  text: string;
  command?: string;
  exitCode?: number;
  files?: ActivityFile[];
  outcome?: 'running' | 'succeeded' | 'failed' | 'unknown';
}

// 一条明确发给 developer1 的飞书消息对应一次运行，同一话题的追问单独记录。
export interface ActivityRun {
  id: string; // 本地生成的 UUID，不使用飞书消息或会话标识
  receivedAt: string;
  finishedAt?: string; // 任务结束前可以为空
  message: string;
  reply?: string; // 已生成的回复，不代表飞书已成功接收
  status: 'received' | 'running' | 'replying' | 'succeeded' | 'failed' | 'interrupted' | 'handled';
  delivery: 'pending' | 'sent' | 'failed' | 'unknown'; // 无法核实历史回传结果时使用 unknown
  source: 'live' | 'history'; // 实时记录或从既有 Codex 会话恢复的历史
  steps: ActivityStep[];
}

// 每次推送一份完整快照，断线重连后直接用新快照替换旧状态。
export interface ActivitySnapshot {
  version: 1;
  connection: 'connecting' | 'online' | 'reconnecting' | 'offline'; // 机器人与飞书的连接状态
  updatedAt: string; // 业务记录的最近更新时间，与写入端保活时间分开
  runs: ActivityRun[];
}
