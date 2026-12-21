/**
 * 工作空间对话框的输入约定。
 * @author Codex
 * @date 2026-12-21
 */
import type { ReactNode } from 'react';

// 工作空间对话框的展示参数
export interface ModalProps {
  title: string; // 同时提供可访问名称
  close: () => void; // 用户按 Esc、点遮罩或关闭按钮时请求上层卸载弹窗
  children: ReactNode;
}
