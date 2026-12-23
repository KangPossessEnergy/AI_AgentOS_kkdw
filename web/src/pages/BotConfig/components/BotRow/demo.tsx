/**
 * 在内存中演示工作区回填和 Bot 字段编辑。
 * @author Codex
 * @date 2026-12-23
 */
import React from 'react';
import { ProForm } from '@ant-design/pro-components';

import BotRow from './index';
import type { Bot } from '@/utils/bot-config';

const BOT: Bot = { id: 'sample', role: '开发工程师', defaultCli: 'codex', workspace: '../demo' };

/** 使用示例路径回填表单，不触发本机选择器或写入文件。 */
const BotRowDemo: React.FC = () => {
  const [form] = ProForm.useForm(); // 仅保存示例的输入值

  return (
    <ProForm form={form} initialValues={{ bots: [BOT] }} submitter={false}>
      <BotRow
        bot={BOT}
        index={0}
        disabled={false}
        choosing={false}
        changed={false}
        choose={(index) => form.setFieldValue(['bots', index, 'workspace'], '/example/project')}
      />
    </ProForm>
  );
};

export default BotRowDemo;
