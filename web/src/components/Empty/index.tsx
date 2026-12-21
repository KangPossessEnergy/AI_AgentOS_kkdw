/**
 * 空列表提示。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { Inbox } from 'lucide-react';

import type { EmptyProps } from './types';

/**
 * 通过同一套图标和间距展示无数据、无收藏或未命中筛选的原因。
 * @param props - 由页面提供的空态说明。
 * @returns 居中的提示区域。
 */
const Empty: React.FC<EmptyProps> = ({ children }) => (
  <div className="empty"><Inbox size={30} />{children}</div>
);

export default Empty;
