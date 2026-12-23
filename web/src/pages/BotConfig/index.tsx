/**
 * 在看板中打开本地 Bot 配置，修改工作区和运行设置。
 * @author Codex
 * @date 2026-12-23
 */
import { Spin } from 'antd';
import { history } from 'umi';
import React, { useEffect, useRef } from 'react';
import { ProForm, type ProFormInstance } from '@ant-design/pro-components';
import { FileJson, FolderOpen, RefreshCw, RotateCcw, Save } from 'lucide-react';

import styles from './index.less';
import BotRow from './components/BotRow';
import type { BotFields } from '@/utils/bot-config';
import { useBotConfig } from './hooks/use-bot-config';

// 每行的字段只在配置页有效，提交时按文件中的原有顺序合并。
interface FormValues {
  bots: BotFields[];
}

/**
 * 进入页面直接展示当前仓库的工作区，用户也可以切换到其他本地配置文件。
 * @returns 本地文件入口或已打开的配置表单。
 */
const BotConfig: React.FC = () => {
  const formRef = useRef<ProFormInstance<FormValues>>(); // 目录选择器只回填用户点击的那一行
  const { file, revision, changed, notice, busy, loadRepository, open, edit, choose, save, reset } =
    useBotConfig();
  const repository = file?.source === 'repository';
  const dirty = changed.length > 0;
  const disabled = busy !== null;

  // Umi 的路由拦截同时处理刷新和关闭页面，保存成功后解除提示。
  useEffect(() => {
    if (!dirty) return;
    const unblock = history.block(({ location, retry }) => {
      if (location.pathname === history.location.pathname || busy === 'save') return;
      if (window.confirm('配置尚未保存，确定放弃修改并离开吗？')) {
        unblock();
        retry();
      }
    });
    return unblock;
  }, [busy, dirty]);

  // 文件选择器必须由用户点击直接触发，取消时继续保留原配置。
  const selectFile = (): void => {
    if (dirty && !window.confirm('打开其他文件会放弃未保存的修改，确定继续吗？')) return;
    void open();
  };

  // 主动重读也会替换现有草稿。
  const reload = (): void => {
    if (!dirty || window.confirm('重新读取仓库配置会放弃未保存的修改，确定继续吗？')) void loadRepository();
  };

  // 表单的 setFieldValue 不触发 onValuesChange，回填后主动更新未保存标记。
  const selectDirectory = async (index: number): Promise<void> => {
    const path = await choose(index);
    const form = formRef.current;
    if (!path || !form) return;
    form.setFieldValue(['bots', index, 'workspace'], path);
    edit(form.getFieldsValue().bots);
  };

  const fileActions = (
    <div className={styles.fileActions}>
      <button type="button" className="secondary" disabled={disabled} onClick={reload}>
        <RefreshCw size={15} aria-hidden />
        {file && !repository ? '返回当前仓库' : '重新读取'}
      </button>
      <button
        type="button"
        className={file ? 'secondary' : 'primary'}
        disabled={disabled && busy !== 'repository'}
        onClick={selectFile}
      >
        <FolderOpen size={17} aria-hidden />
        {busy === 'open' ? '正在读取…' : '选择其他文件'}
      </button>
    </div>
  );

  return file ? (
    <section className={`panel ${styles.editor}`}>
      <header className={styles.header}>
        <div className={styles.file}>
          <FileJson size={24} aria-hidden />
          <div>
            <h2>{file.name}</h2>
            <p>
              {file.bots.length} 个 Bot · {repository ? '当前仓库' : '已选本地文件'}
            </p>
          </div>
        </div>
        {fileActions}
      </header>
      <ProForm<FormValues>
        key={revision}
        formRef={formRef}
        initialValues={{ bots: file.bots }}
        submitter={false}
        requiredMark={false}
        autoFocusFirstInput={false}
        scrollToFirstError={{ block: 'center' }}
        disabled={disabled}
        omitNil={false}
        onValuesChange={(_, values) => edit(values.bots)}
        onFinish={({ bots }) => save(bots)}
      >
        {file.bots.map((bot, index) => (
          <BotRow
            key={bot.id}
            bot={bot}
            index={index}
            repository={repository}
            changed={changed.includes(index)}
            choosing={busy === index}
            disabled={disabled}
            choose={selectDirectory}
          />
        ))}
        <footer className={styles.footer}>
          <p role="status" data-type={notice?.type}>
            {notice?.message ??
              (dirty ? `${changed.length} 个 Bot 有未保存的修改` : '相对路径以 Agent OS 启动目录为准')}
          </p>
          <button type="button" className="secondary" disabled={!dirty || disabled} onClick={reset}>
            <RotateCcw size={15} aria-hidden /> 撤销修改
          </button>
          <button type="submit" className="primary" disabled={!dirty || disabled}>
            <Save size={16} aria-hidden />
            {busy === 'save' ? '正在保存…' : '保存修改'}
          </button>
        </footer>
      </ProForm>
    </section>
  ) : (
    <section className={`panel ${styles.start}`}>
      {busy === 'repository' ? (
        <Spin aria-label="正在读取仓库配置" />
      ) : (
        <div className={styles.symbol}>
          <FileJson size={38} aria-hidden />
        </div>
      )}
      <h1>{busy === 'repository' ? '正在读取仓库配置…' : '打开 Bot 配置文件'}</h1>
      {notice && <p role="alert">{notice.message}</p>}
      {fileActions}
    </section>
  );
};

export default BotConfig;
