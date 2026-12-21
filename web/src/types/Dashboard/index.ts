/**
 * 看板从本地接口或演示数据读取的记录，以及聚合后展示的字段。
 * @author Codex
 * @date 2026-12-21
 */

// 智能体列表和任务详情共用的身份信息
export interface Agent {
  id: string;
  name: string;
  engine: string; // 该智能体默认使用的执行引擎
}

// 列表展示的计划摘要，本地模式只显示归类后的任务名称
export interface Schedule {
  id: string;
  name: string;
  agentId: string;
  rule: string; // 展示用的执行频率，不用它重新调度本地任务
  status: 'active' | 'paused' | 'completed'; // 已启用、已暂停、已完成
  nextRunAt?: string; // ISO 时间，未安排下一次执行时可以为空
}

// 单次触发的执行结果，与计划本身的启用状态分开记录
export interface Run {
  id: string;
  scheduleId: string;
  startedAt: string; // 按开始时间归入浏览器所在时区的自然日
  completedAt?: string; // 缺少结束时间时不参与平均耗时计算
  status: 'running' | 'succeeded' | 'failed' | 'skipped'; // 运行中、成功、失败、已跳过
}

// 一次加载返回同一数据来源的三组记录
export interface DashboardData {
  agents: Agent[];
  schedules: Schedule[];
  runs: Run[];
}

// 历史任务或智能体可能已经移除，仍展示原来的运行记录
export interface RunRow extends Run {
  activityId?: string; // 飞书运行的本地标识，点击后进入实时详情
  activityTitle?: string; // 列表只展示消息摘要，完整原文留在飞书实况
  schedule?: Schedule;
  agent?: Agent;
}

// 历史记录筛选，日期使用 YYYY-MM-DD 并包含首尾两天
export interface RunFilter {
  agentId?: string; // unlinked: 表示找不到关联智能体的记录
  scheduleId?: string;
  status?: Run['status'] | 'finished'; // finished 仅含成功和失败，不含跳过
  from?: string;
  until?: string;
}

// 无法计算的比率和均值用 null 表示，界面要和实际的 0 区分
export interface Summary {
  total: number;
  success: number | null; // 已结束任务的成功百分比，范围为 0～100
  average: number | null; // 已结束且有结束时间的记录平均耗时，单位为秒
  failures: number;
}

// 每日统计保留对应的明细，点击图表时沿用同一批记录
export interface Day extends Summary {
  date: string;
  runs: RunRow[];
}
