/**
 * 演示空间的新建与编辑任务表单。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { Input } from 'antd';
import { ProForm } from '@ant-design/pro-components';

import { guid } from '@/utils';
import styles from './index.less';
import { Modal, Select } from '@/components';
import type { TaskEditorProps } from './types';
import type { Schedule } from '@/types/Dashboard';

// 表单保存展示文案，计算下次计划时间时统一换算为分钟。
const INTERVAL_MINUTES = {
  '每 5 分钟': 5,
  '每 30 分钟': 30,
  '每 1 小时': 60,
  '每 2 小时': 120,
  '每 3 小时': 180,
  '每 24 小时': 1440,
};

// 当前表单只支持固定间隔的演示任务。
interface TaskFields {
  name: string;
  agentId: string;
  rule: keyof typeof INTERVAL_MINUTES;
}

// 沿用原任务标识和启用状态，计划时间仅用于展示，不触发真实调度。
const makeSchedule = (values: TaskFields, task?: Schedule): Schedule => ({
  ...values,
  id: task?.id ?? guid(),
  name: values.name.trim(),
  status: task?.status ?? 'active',
  nextRunAt: new Date(Date.now() + INTERVAL_MINUTES[values.rule] * 60_000).toISOString(),
});

/**
 * 收集任务名称、执行人和频率，校验通过后提交给演示空间。
 *
 * @param props - 候选智能体、已有计划或默认执行人、保存与关闭动作。
 * @returns 由原生对话框承载的 ProForm。
 */
const TaskEditor: React.FC<TaskEditorProps> = ({ agents, task, agentId, save, close }) => {
  const [form] = ProForm.useForm<TaskFields>(); // 同一个表单实例负责校验和读取名称
  const name = ProForm.useWatch('name', form); // 空名称或全为空白时禁止提交

  const initialValues = {
    name: task?.name ?? '',
    agentId: task?.agentId ?? agentId ?? agents[0]?.id,
    rule: task?.rule ?? '每 1 小时',
  };

  // 只有通过 ProForm 校验的字段才生成计划。
  const submit = (values: TaskFields): void => save(makeSchedule(values, task));

  return (
    <Modal title={task ? '编辑任务' : '新建任务'} close={close}>
      <ProForm<TaskFields> form={form} className={styles.editor} initialValues={initialValues} onFinish={submit}
        submitter={false} requiredMark={false} autoFocusFirstInput={false}>
        <ProForm.Item name="name" label="任务名称" rules={[{ required: true, whitespace: true, message: '请输入任务名称' }]}>
          <Input data-focus maxLength={50} placeholder="例如，整理每日工作简报" />
        </ProForm.Item>
        {/* 保留下拉框的原生选择行为，避免弹层挂到 dialog 外后无法接收焦点。 */}
        <ProForm.Item name="agentId" label="执行智能体" rules={[{ required: true, message: '请选择智能体' }]}>
          <Select>
            {agents.map(agent => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
          </Select>
        </ProForm.Item>
        <ProForm.Item name="rule" label="执行频率">
          <Select>
            {Object.keys(INTERVAL_MINUTES).map(rule => <option key={rule} value={rule}>{rule}</option>)}
          </Select>
        </ProForm.Item>
        <p className="note">演示任务只保存在当前浏览器。保存后可手动模拟运行，不会启动真实调度。</p>
        <footer className="actions">
          <button type="button" className="secondary" onClick={close}>取消</button>
          <button type="submit" className="primary" disabled={!name?.trim()}>{task ? '保存修改' : '创建任务'}</button>
        </footer>
      </ProForm>
    </Modal>
  );
};

export default TaskEditor;
