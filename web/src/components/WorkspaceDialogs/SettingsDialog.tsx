/**
 * 工作空间显示名称与数据来源设置。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { Input } from 'antd';
import { ProForm } from '@ant-design/pro-components';

import styles from './index.less';
import { Modal } from '@/components';
import type { SettingsProps, SourcePickerProps } from './types';

const SOURCES = [
  { value: 'demo', label: '演示数据', description: '体验任务管理与模拟运行，操作仅保存在当前浏览器。' },
  { value: 'local', label: '本地数据（只读）', description: '读取本机 Agent OS 配置和运行记录。任务名按类别显示，隐藏原始提示词。' },
] as const;

// 设置表单只提交显示名和数据来源。
type SettingsFields = Pick<SettingsProps, 'username' | 'source'>;

/**
 * 使用可整行点击的单选项展示两种数据来源，保留键盘方向键切换。
 *
 * @param props - 表单内当前值和更新回调，选择时不会立即切换工作区。
 * @returns 带权限说明的数据源选项。
 */
const SourcePicker: React.FC<SourcePickerProps> = ({ value, onChange }) => (
  <fieldset>
    <legend>数据来源</legend>
    {SOURCES.map(item => (
      <label key={item.value} className={styles.choice}>
        <input type="radio" name="source" value={item.value} checked={value === item.value}
          onChange={() => onChange?.(item.value)} />
        <span>{item.label}<small>{item.description}</small></span>
      </label>
    ))}
  </fieldset>
);

/**
 * 修改显示名和数据来源，取消时丢弃本次修改。
 *
 * @param props - 已保存的设置和布局提供的保存、关闭回调。
 * @returns 工作空间设置表单。
 */
const SettingsDialog: React.FC<SettingsProps> = ({ username, source, settings, close }) => {
  const [form] = ProForm.useForm<SettingsFields>(); // 设置草稿只在本次弹窗内有效
  const name = ProForm.useWatch('username', form); // 显示名去掉空白后不能为空

  // 把校验后的设置交还布局，由布局判断是否需要切换路由。
  const submit = (values: SettingsFields): void => settings(values.username.trim(), values.source);

  return (
    <Modal title="工作空间设置" close={close}>
      <ProForm<SettingsFields> form={form} className={styles.settings} initialValues={{ username, source }}
        onFinish={submit} submitter={false} requiredMark={false} autoFocusFirstInput={false}>
        <ProForm.Item name="username" label="显示名称" rules={[{ required: true, whitespace: true, message: '请输入显示名称' }]}>
          <Input data-focus required maxLength={12} />
        </ProForm.Item>
        <ProForm.Item name="source" noStyle>
          <SourcePicker />
        </ProForm.Item>
        <footer className="actions">
          <button type="button" className="secondary" onClick={close}>取消</button>
          <button type="submit" className="primary" disabled={!name?.trim()}>保存设置</button>
        </footer>
      </ProForm>
    </Modal>
  );
};

export default SettingsDialog;
