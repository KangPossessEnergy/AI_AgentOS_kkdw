/**
 * 状态标签。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';

import type { StatusProps } from './types';
import { statusNames } from '@/utils/dashboard';

/**
 * 为计划与运行记录显示对应的中文标签，颜色只作为辅助提示。
 * @param props - 计划状态、运行状态或已结束筛选值。
 * @returns 带状态文字和圆点的标签。
 */
const Status: React.FC<StatusProps> = ({ value }) => (
  <span className={`status ${value}`}>{statusNames[value]}</span>
);

export default Status;
