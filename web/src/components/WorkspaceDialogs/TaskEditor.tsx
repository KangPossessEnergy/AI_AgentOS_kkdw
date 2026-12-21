import React from 'react';
import { Input } from 'antd';
import { ProForm } from '@ant-design/pro-components';

import styles from './index.less';
import { Modal, Select } from '@/components';
import type { Agent, Schedule } from '@/types/Dashboard';

interface TaskEditorProps {
  agents: Agent[];
  task?: Schedule;
  agentId?: string;
  save: (task: Schedule) => void;
  close: () => void;
}

const intervals = {
  '每 5 分钟': 5,
  '每 30 分钟': 30,
  '每 1 小时': 60,
  '每 2 小时': 120,
  '每 3 小时': 180,
  '每 24 小时': 1440,
};

interface TaskFields {
  name: string;
  agentId: string;
  rule: keyof typeof intervals;
}

// 演示任务的新建与编辑
const TaskEditor: React.FC<TaskEditorProps> = ({ agents, task, agentId, save, close }) => {
  const [form] = ProForm.useForm<TaskFields>();
  const name = ProForm.useWatch('name', form);

  const initialValues = {
    name: task?.name ?? '',
    agentId: task?.agentId ?? agentId ?? agents[0]?.id,
    rule: task?.rule ?? '每 1 小时',
  };

  const submit = (values: TaskFields): void => {
    save({
      ...values,
      id: task?.id ?? crypto.randomUUID(),
      name: values.name.trim(),
      status: task?.status ?? 'active',
      nextRunAt: new Date(Date.now() + intervals[values.rule] * 60_000).toISOString(),
    });
  };

  return (
    <Modal title={task ? '编辑任务' : '新建任务'} close={close}>
      <ProForm<TaskFields> form={form} className={styles.editor} initialValues={initialValues} onFinish={submit}
        submitter={false} requiredMark={false} autoFocusFirstInput={false}>
        <ProForm.Item name="name" label="任务名称" rules={[{ required: true, whitespace: true, message: '请输入任务名称' }]}>
          <Input data-focus maxLength={50} placeholder="例如，整理每日工作简报" />
        </ProForm.Item>
        <ProForm.Item name="agentId" label="执行智能体" rules={[{ required: true, message: '请选择智能体' }]}>
          <Select>
            {agents.map(agent => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
          </Select>
        </ProForm.Item>
        <ProForm.Item name="rule" label="执行频率">
          <Select>
            {Object.keys(intervals).map(rule => <option key={rule} value={rule}>{rule}</option>)}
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

export { TaskEditor };
