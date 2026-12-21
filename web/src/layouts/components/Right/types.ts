/**
 * 路由页面的共享数据和加载失败处理。
 * @author Codex
 * @date 2026-12-21
 */
import type { WorkspaceContext } from '@/hooks/use-workspace';

/** 读取本地数据失败时，用户仍可通过设置切换数据来源。 */
export interface RightProps {
  context: WorkspaceContext;
  openSettings: () => void;
}
