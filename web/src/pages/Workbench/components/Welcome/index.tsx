import React from 'react';
import { CalendarDays, ChevronDown, MoonStar, Sun } from 'lucide-react';

import styles from './index.less';
import type { Workspace } from '@/hooks/use-dashboard';

interface WelcomeProps {
  workspace: Workspace;
  active: number;
}

// 当日概览和历史日期切换
const Welcome: React.FC<WelcomeProps> = ({ workspace, active }) => {
  const { now, username, date, dates, setSelected, reviewing } = workspace;
  const day = new Date(date + 'T12:00:00');
  const hour = now.getHours();
  const greeting = hour < 6 ? '夜深了' : hour < 12 ? '上午好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好';
  const Icon = hour < 6 || hour >= 18 ? MoonStar : Sun;

  return (
    <section className={styles.welcome}>
      <h1>
        <span>{reviewing ? '运行回顾' : `${greeting}，${username}`}</span>
        {!reviewing && <Icon size={29} strokeWidth={2.1} />}
      </h1>
      <p>
        <label className={styles.dayPicker}>
          <CalendarDays size={16} />
          {day.toLocaleDateString('zh-CN', { dateStyle: 'long' })}　星期{'日一二三四五六'[day.getDay()]}
          <ChevronDown size={13} />
          <select aria-label="看板日期" value={date} onChange={event => setSelected(event.target.value)}>
            {dates.map((key, i) => (
              <option key={key} value={key}>{i === 0 ? '今天 · ' : ''}{key}</option>
            ))}
          </select>
        </label>
        <span>
          {reviewing ? <button type="button" onClick={() => setSelected(dates[0])}>回到今天</button>
            : active ? <><b>{active}</b> 个智能体运行中</> : '暂无智能体运行'}
        </span>
      </p>
    </section>
  );
};

export default Welcome;
