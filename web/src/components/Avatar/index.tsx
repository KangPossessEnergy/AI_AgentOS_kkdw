/**
 * 智能体头像。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useId } from 'react';

import type { AvatarProps } from './types';
import { AGENT_COLORS } from '@/constants/dashboard';

/**
 * 按智能体在团队里的顺序分配头像颜色，配色与执行占比图一致。
 * @param props - 智能体下标和显示尺寸。
 * @returns 仅用于装饰的头像，名称由旁边的文字提供。
 */
const Avatar: React.FC<AvatarProps> = ({ index, size = 32 }) => {
  const id = useId(); // 每个头像独立引用自己的渐变，避免列表中出现重复的 SVG 标识
  const variant = Math.max(0, index) % AGENT_COLORS.length;
  const color = AGENT_COLORS[variant];
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className="avatar" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2="0.24" y2="1">
          <stop stopColor="white" stopOpacity=".8" />
          <stop offset=".95" stopColor="white" stopOpacity=".05" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="20" fill={color} opacity=".16" />
      <path d="M20 13V8" stroke={color} strokeWidth="2" />
      <circle cx="20" cy="7" r="2.2" fill={color} />
      <rect x="4" y="18" width="32" height="9.5" rx="3.3" fill={color} />
      <rect x="7" y="11" width="26" height="21" rx="9" fill={color} />
      <rect x="7" y="11" width="26" height="21" rx="9" fill={`url(#${id})`} />
      <rect x="10" y="16" width="20" height="12" rx="5.8" fill="#433938" />
      {variant === 2 ? (
        <path d="M14 23q2-4.5 4 0m4 0q2-4.5 4 0" fill="none" stroke="white" strokeLinecap="round" strokeWidth="1.7" />
      ) : (
        <g fill="#fff">
          <rect x="14.5" y="19.5" width="2.8" height="5.1" rx="1.4" />
          <rect x="22.7" y="19.5" width="2.8" height="5.1" rx="1.4" />
        </g>
      )}
    </svg>
  );
};

export default Avatar;
