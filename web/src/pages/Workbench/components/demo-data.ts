/**
 * 工作台组件示例共用同一个固定时间的内存快照，不读取本地文件和浏览器偏好。
 * @author Codex
 * @date 2026-12-21
 */
import { createDemo } from '@/mock/dashboard';
import { dailyStats, getRows } from '@/utils/dashboard';

export const DEMO_TIME = new Date(2026, 11, 21, 10);
const SNAPSHOT = createDemo(DEMO_TIME);
export const DEMO_AGENTS = SNAPSHOT.agents;
export const DEMO_DAYS = dailyStats(getRows(SNAPSHOT), DEMO_TIME, 60);
