/**
 * 收藏按钮。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { Star } from 'lucide-react';

import type { FavoriteProps } from './types';

/**
 * 在任务列表与详情中切换同一份收藏，按钮只通知上层处理点击。
 * @param props - 当前收藏状态和切换回调。
 * @returns 能向读屏软件报告选中状态的星标按钮。
 */
const Favorite: React.FC<FavoriteProps> = ({ saved, toggle }) => (
  <button type="button" className={`icon-button star ${saved ? 'saved' : ''}`} onClick={toggle}
    aria-pressed={saved} aria-label={saved ? '取消收藏' : '收藏任务'} title={saved ? '取消收藏' : '收藏任务'}>
    <Star size={18} fill={saved ? 'currentColor' : 'none'} />
  </button>
);

export default Favorite;
