/**
 * 飞书实况页面读取当前工作空间的事件流。
 * @author Codex
 * @date 2026-12-21
 */
import { useWorkspace } from './use-workspace';
import type { ActivityFeed } from '@/types/Activity';

/** 返回布局已建立的订阅，页面切换和移动端详情不额外连接机器人。 */
export const useActivity = (): ActivityFeed => useWorkspace().workspace.activity;
