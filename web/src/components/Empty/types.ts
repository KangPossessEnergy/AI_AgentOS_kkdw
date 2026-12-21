/**
 * 空列表提示的输入约定。
 * @author Codex
 * @date 2026-12-21
 */
import type { ReactNode } from 'react';

// 空列表提示的展示参数
export interface EmptyProps {
  children: ReactNode; // 可以包含图标或引导用户继续操作的文字
}
