/**
 * 离线切换工作台当日问候和历史回顾。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useState } from 'react';

import Welcome from './index';
import { DEMO_TIME, DEMO_DAYS } from '../demo-data';

const DATES = DEMO_DAYS.map(day => day.date).reverse();

/**
 * 固定快照日期为第一项，其余日期用于回顾历史。
 * @returns 能选择日期和返回今天的欢迎区。
 */
const WelcomeDemo: React.FC = () => {
  const [date, setSelected] = useState(DATES[0]); // 初次展示快照当天的运行状态。
  const workspace = {
    now: DEMO_TIME,
    username: 'KK',
    date,
    dates: DATES,
    setSelected,
    reviewing: date !== DATES[0],
  };

  return <Welcome workspace={workspace} active={2} />;
};

export default WelcomeDemo;
