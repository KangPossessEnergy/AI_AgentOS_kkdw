/**
 * 原生下拉选择框的离线用法。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';

import Select from './index';

/** 演示原生下拉选择框在页面中的用法。 */
const SelectDemo: React.FC = () => {
  return <Select aria-label="周期" defaultValue="7"><option value="7">近 7 天</option><option value="14">近 14 天</option></Select>;
};

export default SelectDemo;
