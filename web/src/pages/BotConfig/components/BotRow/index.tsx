/**
 * 每个 Bot 的工作区、引擎和角色设置。
 * @author Codex
 * @date 2026-12-23
 */
import { Button, Input } from 'antd';
import React, { useState } from 'react';
import { ChevronDown, FolderOpen } from 'lucide-react';
import { ProForm, ProFormTextArea } from '@ant-design/pro-components';

import styles from './index.less';
import type { BotRowProps } from './types';
import { Avatar, Select } from '@/components';
import type { BotFields } from '@/utils/bot-config';

/**
 * 展示一个 Bot 的原始工作区，可输入路径或从本机选择目录。
 * @param props - 配置行、编辑状态及选择目录的操作。
 * @returns 按文件顺序注册到同一个表单的设置项。
 */
const BotRow: React.FC<BotRowProps> = ({ bot, index, repository, changed, choosing, disabled, choose }) => {
  const [expanded, setExpanded] = useState(false); // 首屏只展示各个 Bot 的工作区和引擎
  const fields: BotFields | undefined = ProForm.useWatch(['bots', index]); // 同步角色摘要、完整路径与引擎提示
  const { role, workspace, defaultCli } = fields ?? bot;
  const title = role
    .split(/[，,。\n]/, 1)[0]
    .replace(/^你是/, '')
    .trim();
  const extraId = `bot-details-${index}`;

  return (
    <section className={styles.row} aria-label={bot.id}>
      <div className={styles.main} data-repository={repository}>
        <div className={styles.identity}>
          <Avatar index={index} size={40} />
          <div>
            <strong>
              {bot.id}
              {changed && <i aria-label="未保存" />}
            </strong>
            <span>
              {bot.enabled === false && '已停用 · '}
              {title}
            </span>
          </div>
        </div>
        <ProForm.Item
          name={['bots', index, 'workspace']}
          label="工作区"
          rules={[
            { required: bot.workspace !== undefined, whitespace: true, message: '请输入工作区路径' },
            { pattern: /^[^\0\r\n]*$/, message: '路径不能包含换行符或空字符' },
          ]}
        >
          <Input
            title={workspace}
            aria-label={`${bot.id} 工作区`}
            placeholder="继承默认工作区"
            autoComplete="off"
            spellCheck={false}
            suffix={
              <Button
                type="text"
                title="选择目录"
                aria-label={`为 ${bot.id} 选择目录`}
                icon={<FolderOpen size={16} aria-hidden />}
                disabled={disabled}
                loading={choosing}
                onClick={() => choose(index)}
              >
                选择目录
              </Button>
            }
          />
        </ProForm.Item>
        <ProForm.Item
          name={['bots', index, 'defaultCli']}
          label="默认引擎"
          extra={bot.id === 'developer1' && defaultCli === 'claude' ? '单机器人模式仅支持 Codex' : undefined}
        >
          <Select aria-label={`${bot.id} 默认引擎`} disabled={disabled}>
            <option value="codex">Codex</option>
            <option value="claude">Claude</option>
          </Select>
        </ProForm.Item>
        {!repository && (
          <button
            type="button"
            className={`secondary ${styles.expand}`}
            aria-label={`${bot.id} 角色与提示词`}
            aria-expanded={expanded}
            aria-controls={extraId}
            disabled={!role.trim()}
            onClick={() => setExpanded(!expanded)}
          >
            更多
            <ChevronDown size={15} aria-hidden />
          </button>
        )}
      </div>
      {/* 摘要中的角色仅用于识别成员，不可覆盖授权文件里的完整角色。 */}
      {repository ? (
        <ProForm.Item name={['bots', index, 'role']} hidden>
          <Input readOnly />
        </ProForm.Item>
      ) : (
        <div className={styles.extra} hidden={!expanded} id={extraId}>
          <ProFormTextArea
            name={['bots', index, 'role']}
            label="角色"
            rules={[{ required: true, whitespace: true, message: '请输入角色' }]}
            fieldProps={{ rows: 3, 'aria-label': `${bot.id} 角色` }}
          />
          <ProFormTextArea
            name={['bots', index, 'systemPrompt']}
            label="系统提示词"
            placeholder="可选"
            fieldProps={{ rows: 3, 'aria-label': `${bot.id} 系统提示词` }}
          />
        </div>
      )}
    </section>
  );
};

export default BotRow;
