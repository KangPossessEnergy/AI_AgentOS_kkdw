/**
 * 工作空间对话框。
 * @author Codex
 * @date 2026-12-21
 */
import { X } from 'lucide-react';
import React, { useId, useLayoutEffect, useRef } from 'react';

import type { ModalProps } from './types';

/**
 * 统一详情和编辑表单的键盘焦点、遮罩点击与关闭操作。
 * @param props - 标题、业务内容和关闭请求的处理方法。
 * @returns 原生模态对话框，挂载即打开，卸载时关闭。
 */
const Modal: React.FC<ModalProps> = ({ children, title, close }) => {
  const ref = useRef<HTMLDialogElement>(null); // 保存当前对话框，限定初始焦点的查找范围
  const labelId = useId();

  // 显示时优先聚焦指定字段，在 DOM 移除前关闭，让浏览器把焦点交回触发按钮。
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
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

export default Modal;
