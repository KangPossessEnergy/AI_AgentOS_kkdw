import React, { useEffect, useId, useRef } from 'react';
import { ChevronDown, Inbox, Star, X } from 'lucide-react';

import { statusNames } from '@/utils/dashboard';

export const palette = ['#f8793f', '#61b6a1', '#f7b447', '#a592d6', '#d47f78', '#819ac3'];

export const Avatar: React.FC<{ index: number; size?: number }> = ({ index, size = 32 }) => {
  const id = useId();
  const variant = Math.max(0, index) % palette.length;
  const color = palette[variant];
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

export const Status: React.FC<{ value: keyof typeof statusNames }> = ({ value }) => (
  <span className={`status ${value}`}>{statusNames[value]}</span>
);

export const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="empty"><Inbox size={30} />{children}</div>
);

export const Favorite: React.FC<{ saved: boolean; toggle: () => void }> = ({ saved, toggle }) => (
  <button type="button" className={`icon-button star ${saved ? 'saved' : ''}`} onClick={toggle}
    aria-pressed={saved} aria-label={saved ? '取消收藏' : '收藏任务'} title={saved ? '取消收藏' : '收藏任务'}>
    <Star size={18} fill={saved ? 'currentColor' : 'none'} />
  </button>
);

export const Select: React.FC<React.ComponentProps<'select'>> = props => (
  <span className="select">
    <select {...props} />
    <ChevronDown size={14} />
  </span>
);

interface DialogProps {
  title: string;
  close: () => void;
  children: React.ReactNode;
}

// 使用原生模态框限制焦点并支持 Esc 和键盘导航。
export const Modal: React.FC<DialogProps> = ({ children, title, close }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const labelId = useId();

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-focus]')?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} aria-labelledby={labelId} onCancel={close}
      onClick={e => { if (e.target === ref.current) close(); }}>
      <section className="dialog-body">
        <header className="section-head">
          <h2 id={labelId}>{title}</h2>
          <button type="button" className="icon-button" onClick={close} aria-label="关闭"><X size={19} /></button>
        </header>
        {children}
      </section>
    </dialog>
  );
};
