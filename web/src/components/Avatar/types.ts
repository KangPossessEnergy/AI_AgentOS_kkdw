/**
 * 智能体头像的输入约定。
 * @author Codex
 * @date 2026-12-21
 */
// 智能体头像的展示参数
export interface AvatarProps {
  index: number; // 从 0 开始，未关联时传 -1，使用第一种配色
  size?: number; // 头像边长，单位为像素，默认 32
}
