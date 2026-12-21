/**
 * 原生下拉选择框。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { ChevronDown } from 'lucide-react';

import type { SelectProps } from './types';

/**
 * 复用看板的下拉外观，保留手机系统选择器以及原生键盘操作。
 * @param props - 传给原生 select 的选项、当前值、可访问名称和事件。
 * @returns 带下拉图标的原生选择框。
 */
const Select: React.FC<SelectProps> = props => (
  <span className="select">
    <select {...props} />
    <ChevronDown size={14} />
  </span>
);

export default Select;
