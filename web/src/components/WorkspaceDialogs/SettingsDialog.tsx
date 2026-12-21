import React, { useState } from 'react';

import styles from './index.less';
import { Modal } from '@/components';
import type { DialogProps } from './types';
import type { Source } from '@/hooks/use-dashboard';

interface SettingsProps extends Pick<DialogProps, 'settings' | 'close'> {
  username: string;
  source: Source;
}

const sources = [
  { value: 'demo', label: '演示数据', description: '体验任务管理与模拟运行，操作仅保存在当前浏览器。' },
  { value: 'local', label: '本地数据（只读）', description: '读取本机 Agent OS 配置和运行记录。任务名按类别显示，隐藏原始提示词。' },
] as const;

// 工作空间设置
const SettingsDialog: React.FC<SettingsProps> = ({ username, source, settings, close }) => {
  const [name, setName] = useState(username);
  const [selected, setSelected] = useState(source);

  const submit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (name.trim()) settings(name.trim(), selected);
  };

  return (
    <Modal title="工作空间设置" close={close}>
      <form className={styles.settings} onSubmit={submit}>
        <label>显示名称
          <input data-focus required maxLength={12} value={name} onChange={e => setName(e.target.value)} />
        </label>
        <fieldset>
          <legend>数据来源</legend>
          {sources.map(({ value, label, description }) => (
            <label key={value} className={styles.choice}>
              <input type="radio" name="source" checked={selected === value} onChange={() => setSelected(value)} />
              <span>{label}<small>{description}</small></span>
            </label>
          ))}
        </fieldset>
        <footer className="actions">
          <button type="button" className="secondary" onClick={close}>取消</button>
          <button type="submit" className="primary" disabled={!name.trim()}>保存设置</button>
        </footer>
      </form>
    </Modal>
  );
};

export { SettingsDialog };
