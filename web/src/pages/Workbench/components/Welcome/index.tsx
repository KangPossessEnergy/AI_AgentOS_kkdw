/**
 * 工作台问候语和历史日期选择。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { CalendarDays, ChevronDown, MoonStar, Sun } from 'lucide-react';

import styles from './index.less';
import type { WelcomeProps } from './types';

// 使用工作空间快照的本地小时决定问候语。
const greetingFor = (hour: number): string => {
  if (hour < 6) return '夜深了';
  if (hour < 12) return '上午好';
  if (hour < 14) return '中午好';
  return hour < 18 ? '下午好' : '晚上好';
};

/**
 * 展示当天的问候或历史回顾入口，切换日期时通知工作空间重新汇总。
 * @param props - 包含今天和有运行记录的日期、用户称呼与运行中的智能体数量。
 * @returns 看板页头。回顾时隐藏当前运行数，避免误认为它是历史数据。
 */
const Welcome: React.FC<WelcomeProps> = ({ workspace, active }) => {
  const { now, username, date, dates, setSelected, reviewing } = workspace;
  // 使用本地正午解析日期，避免按 UTC 零点解析导致星期偏移。
  const day = new Date(date + 'T12:00:00');
  const hour = now.getHours();
  const Icon = hour < 6 || hour >= 18 ? MoonStar : Sun;

  return (
    <section className={styles.welcome}>
      <h1>
        <span>{reviewing ? '运行回顾' : `${greetingFor(hour)}，${username}`}</span>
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
