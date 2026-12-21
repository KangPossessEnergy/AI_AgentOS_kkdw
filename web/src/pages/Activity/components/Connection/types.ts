/**
 * 机器人连接与看板连接的显示约定。
 * @author Codex
 * @date 2026-12-21
 */
import type { ActivityFeed } from '@/types/Activity';

// 直接沿用工作空间的同步状态，组件自身不重复订阅。
export type ConnectionProps = ActivityFeed;
