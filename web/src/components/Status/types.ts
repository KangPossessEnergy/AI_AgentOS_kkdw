/**
 * 状态标签的输入约定。
 * @author Codex
 * @date 2026-12-21
 */
import type { statusNames } from '@/utils/dashboard';

// 状态标签的展示参数
export interface StatusProps {
  value: keyof typeof statusNames;
}
