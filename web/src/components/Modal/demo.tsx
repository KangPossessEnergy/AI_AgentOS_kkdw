/**
 * 工作空间对话框的离线用法。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useState } from 'react';

import Modal from './index';

/** 演示工作空间对话框在页面中的用法。 */
const ModalDemo: React.FC = () => {
  const [visible, setVisible] = useState(false); // 打开后可用 Esc 或关闭按钮退出
  return (
    <>
      <button type="button" onClick={() => setVisible(true)}>显示详情</button>
      {visible && <Modal title="任务详情" close={() => setVisible(false)}>工作简报生成</Modal>}
    </>
  );
};

export default ModalDemo;
