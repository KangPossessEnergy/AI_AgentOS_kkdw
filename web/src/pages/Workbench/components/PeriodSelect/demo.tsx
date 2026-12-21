/**
 * 演示选择统计天数后由调用方回填当前周期。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useState } from 'react';

import PeriodSelect from './index';
import type { Period } from '../../types/charts-data';

/**
 * 在七天、十四天和三十天之间切换。
 * @returns 由示例独立维护天数的趋势周期选择器。
 */
const PeriodSelectDemo: React.FC = () => {
  const [period, setPeriod] = useState<Period>(7); // 初始值与工作台一致。
  return <PeriodSelect title="执行趋势" value={period} change={setPeriod} />;
};

export default PeriodSelectDemo;
