/**
 * 执行趋势和智能体占比共同使用的周期选择器。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';

import { Select } from '@/components';
import type { PeriodSelectProps } from './types';
import { PERIOD_TICKS } from '../../constants/charts';
import type { Period } from '../../types/charts-data';

/**
 * 只切换当前图表的统计天数，结束日期由看板统一指定。
 * @param props - 图表名称、已选天数和切换回调。
 * @returns 带图表名称的周期下拉框。
 */
const PeriodSelect: React.FC<PeriodSelectProps> = ({ title, value, change }) => {
  // 原生下拉框返回字符串，仅允许选择有横轴配置的天数。
  const selectPeriod = (event: React.ChangeEvent<HTMLSelectElement>): void => {
    const period = Number(event.target.value);
    if (Object.hasOwn(PERIOD_TICKS, period)) change(period as Period);
  };

  return (
    <Select aria-label={title + '周期'} value={value} onChange={selectPeriod}>
      {Object.keys(PERIOD_TICKS).map(days => <option key={days} value={days}>近 {days} 天</option>)}
    </Select>
  );
};

export default PeriodSelect;
