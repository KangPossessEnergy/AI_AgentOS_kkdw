/**
 * 单个 Bot 的配置行参数。
 * @author Codex
 * @date 2026-12-23
 */
import type { Bot } from '@/utils/bot-config';

// 字段值由外层 ProForm 维护，行组件只负责展示和触发目录选择。
export interface BotRowProps {
  bot: Bot;
  index: number;
  repository?: boolean; // 仓库只读摘要不含完整角色和系统提示词
  changed: boolean;
  choosing: boolean;
  disabled: boolean;
  choose: (index: number) => void;
}
