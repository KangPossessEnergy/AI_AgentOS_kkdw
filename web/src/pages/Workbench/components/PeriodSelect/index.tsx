import React from 'react';

import { Select } from '@/components';
import { PERIOD_TICKS } from '../../constants/charts';

interface PeriodSelectProps {
  title: string;
  value: number;
  change: (period: number) => void;
}

const PeriodSelect: React.FC<PeriodSelectProps> = ({ title, value, change }) => (
  <Select aria-label={title + '周期'} value={value} onChange={event => change(Number(event.target.value))}>
    {Object.keys(PERIOD_TICKS).map(days => <option key={days} value={days}>近 {days} 天</option>)}
  </Select>
);

export default PeriodSelect;
