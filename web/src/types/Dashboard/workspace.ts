/**
 * 工作空间的数据来源、浏览器偏好和页面操作约定。
 * @author Codex
 * @date 2026-12-21
 */
import type { ActivityFeed } from '../Activity';
import type { DashboardData, Day, Run, RunRow, Schedule } from './index';

/** demo 使用浏览器内的演示记录，local 只读本机已保存的运行结果。 */
export type Source = 'demo' | 'local';

// 浏览器只持久化用户改过的演示计划和手动模拟的运行结果
export interface DemoChanges {
  tasks: Schedule[];
  runs: Run[];
}

// 刷新失败时保留上次成功读取的数据，并单独给出错误提示
export interface LocalDashboard {
  local: DashboardData;
  loading: boolean;
  error: string;
}

// 模型只处理数据和操作，弹窗与页面导航由布局管理
export interface DashboardModel extends Omit<LocalDashboard, 'local'> {
  data: DashboardData;
  source: Source;
  isDemo: boolean;
  now: Date; // 当前快照的采样时间
  username: string;
  saved: string[]; // 当前数据源的收藏任务 ID
  lastReadId: string; // 最近标记为已读的失败记录 ID
  setSource: (source: Source) => void;
  setUsername: (username: string) => void;
  toggle: (id: string) => void;
  refresh: () => void;
  readAlert: (id: string) => void;
  save: (task: Schedule) => void;
  simulate: (task: Schedule) => Run;
}

// 页面可读取的工作空间，日期及通知状态从同一份运行记录推导
export interface Workspace extends Omit<DashboardModel, 'readAlert' | 'lastReadId'> {
  activity: ActivityFeed; // 同一浏览器标签页只建立一条实况连接
  rows: RunRow[];
  days: Day[];
  date: string; // 自动选定或手动选定的统计截止日
  dates: string[]; // 今天及有记录的日期，按时间倒序去重
  reviewing: boolean;
  alerts: RunRow[];
  unread: boolean;
  setSelected: (date: string) => void;
  markRead: () => void;
}
