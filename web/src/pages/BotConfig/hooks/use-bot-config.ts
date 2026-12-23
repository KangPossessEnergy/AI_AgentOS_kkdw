/**
 * 管理配置原文和本次编辑，不把工作区路径或提示词存入看板偏好。
 * @author Codex
 * @date 2026-12-23
 */
import { isAxiosError } from 'axios';
import { useCallback, useEffect, useRef, useState } from 'react';

import { collectChanges } from '../utils/config';
import { fileError, openFile, saveFile, supportsFilePicker, type LocalFile } from '../utils/file';
import {
  getRepositoryConfig,
  pickWorkspaceDirectory,
  saveRepositoryConfig,
  saveSystemFile,
  selectSystemFile,
} from '@/services/BotConfig';
import {
  ConfigError,
  changedFields,
  parseBots,
  serializeBots,
  type Bot,
  type BotFields,
  type RepositoryConfig,
  type SelectedConfig,
} from '@/utils/bot-config';

// 文件来源决定保存目标，同名或内容相同的文件也不互相替代。
type ConfigFile =
  | (RepositoryConfig & { source: 'repository'; name: 'config/bots.json' })
  | (SelectedConfig & { source: 'system' })
  | (LocalFile & { source: 'selected'; bots: Bot[] });

// 数字表示正在为哪一行选择工作区，操作结束前不允许切换文件或保存。
type Operation = 'repository' | 'open' | 'save' | number | null;

// 文件读写和目录选择共用一处反馈，取消选择时沿用现有表单。
interface Notice {
  type: 'error' | 'success';
  message: string;
}

// 表单使用数组下标定位每个 Bot，不把用户文件中的标识当作表单键。
interface ConfigEditor {
  file?: ConfigFile;
  revision: number;
  changed: number[];
  busy: Operation;
  notice?: Notice;
  loadRepository: () => Promise<void>;
  open: () => Promise<void>;
  edit: (values: BotFields[]) => void;
  reset: () => void;
  save: (values: BotFields[]) => Promise<void>;
  choose: (index: number) => Promise<string | null>;
}

// 超时或已有系统弹窗时提供对应的下一步，不展示系统进程的错误原文。
const directoryError = (error: unknown): string => {
  if (isAxiosError(error)) {
    if (error.response?.status === 409) return '请先完成已打开的目录选择。';
    if (error.response?.status === 504 || error.code === 'ECONNABORTED') return '选择目录超时，请重试。';
  }
  return '无法打开本机目录选择器，请手动输入工作区路径。';
};

// 浏览器优先保留原文件句柄。内嵌页面没有文件选择权限时，由本机对话框绑定文件。
const selectFile = async (signal: AbortSignal): Promise<ConfigFile | null> => {
  if (supportsFilePicker()) {
    try {
      const file = await openFile();
      return { ...file, bots: parseBots(file.text), source: 'selected' };
    } catch (error) {
      if (!(error instanceof DOMException && ['NotSupportedError', 'SecurityError'].includes(error.name))) {
        throw error;
      }
    }
  }
  const selected = await selectSystemFile(signal);
  return selected && { ...selected, source: 'system' };
};

// 系统选择器的错误不包含可供页面展示的文件原文。
const openError = (error: unknown): string => {
  if (error instanceof ConfigError) return error.message;
  if (!isAxiosError(error)) return fileError(error);
  switch (error.response?.status) {
    case 400:
      return '无法识别 Bot 配置，请选择有效的 JSON 文件。';
    case 409:
      return '请先完成已打开的文件选择。';
    case 504:
      return '文件选择超时，请重试。';
    default:
      return '无法打开文件，请检查本机选择器或使用支持文件读写的浏览器。';
  }
};

// 只有浏览器句柄直接操作本地文件，另外两种来源分别走固定的保存接口。
const persist = async (file: ConfigFile, values: BotFields[]): Promise<ConfigFile> => {
  if (file.source === 'selected') {
    const text = serializeBots(file, values);
    const bots = parseBots(text);
    await saveFile(file, text);
    return { ...file, text, bots };
  }
  const changes = collectChanges(file.bots, values, file.source === 'repository');
  if (file.source === 'repository') {
    const saved = await saveRepositoryConfig(file.version, changes);
    return { ...file, ...saved };
  }
  const saved = await saveSystemFile(file, changes);
  return { ...saved, source: 'system' };
};

// 写入失败时不切换来源，不下载副本，保留当前草稿以便核对。
const saveError = (error: unknown, source: ConfigFile['source']): string => {
  if (error instanceof ConfigError) return error.message;
  if (source === 'selected') return fileError(error);
  const status = isAxiosError(error) ? error.response?.status : undefined;
  if (status === 409) {
    return source === 'repository'
      ? '仓库配置已被修改，请重新读取后再编辑。'
      : '本地文件已被修改，请重新选择后再编辑。';
  }
  if (status === 403 && source === 'system') return '文件授权已失效，请重新选择文件。';
  if (status === 400) return '配置或修改内容无效，请检查工作区和引擎。';
  if (status === 413) return '本次修改内容过大，请减少修改后重试。';
  return '无法保存配置，请检查本机看板服务和文件权限。';
};

/** 协调文件选择、工作区回填与保存，操作失败时保留正在编辑的内容。 */
export const useBotConfig = (): ConfigEditor => {
  const [file, setFile] = useState<ConfigFile>(); // 当前来源和表单初始值
  const [revision, setRevision] = useState(0); // 更换同名文件时也重建表单
  const [changed, setChanged] = useState<number[]>([]); // 相对初始值有改动的行
  const [busy, setBusy] = useState<Operation>('repository'); // 空闲时允许编辑和更换文件
  const [notice, setNotice] = useState<Notice>(); // 操作结果，不展示异常中的原始路径
  const request = useRef<AbortController>(); // 读取仓库与选择目录不会同时进行

  // 按最新文件重建表单，同时清除旧的校验错误和行标记。
  const reset = useCallback((): void => {
    setRevision((value) => value + 1);
    setChanged([]);
    setNotice(undefined);
  }, []);

  // 每次进入和主动切回当前仓库时重新读取，旧请求不得覆盖手动选择的文件。
  const loadRepository = useCallback(async (): Promise<void> => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy('repository');
    setNotice(undefined);
    try {
      const config = await getRepositoryConfig(controller.signal);
      if (controller.signal.aborted) return;
      setFile({ ...config, source: 'repository', name: 'config/bots.json' });
      reset();
    } catch (error) {
      if (controller.signal.aborted) return;
      const missing = isAxiosError(error) && error.response?.status === 404;
      setNotice({
        type: 'error',
        message: missing
          ? '当前仓库没有 config/bots.json。'
          : '无法读取 config/bots.json，请检查本机看板服务和文件格式。',
      });
    } finally {
      if (!controller.signal.aborted) setBusy(null);
    }
  }, [reset]);

  // 离开页面时取消正在读取的仓库配置或目录选择请求。
  useEffect(() => {
    void loadRepository();
    return () => request.current?.abort();
  }, [loadRepository]);

  // 选错文件或取消时保留当前文件和草稿。
  const open = async (): Promise<void> => {
    if (busy !== null && busy !== 'repository') return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy('open');
    try {
      const next = await selectFile(controller.signal);
      if (!next || controller.signal.aborted) return;
      setFile(next);
      reset();
    } catch (error) {
      if (controller.signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) return;
      setNotice({ type: 'error', message: openError(error) });
    } finally {
      if (!controller.signal.aborted) setBusy(null);
    }
  };

  // 手工还原字段后取消该行的未保存标记。
  const edit = (values: BotFields[]): void => {
    if (!file) return;
    setNotice(undefined);
    setChanged(
      file.bots.flatMap((bot, index) =>
        Object.keys(changedFields(bot, values[index])).length ? [index] : [],
      ),
    );
  };

  // 请求只携带打开选择器的标志，不发送配置文件或原工作区。
  const choose = async (index: number): Promise<string | null> => {
    if (busy !== null) return null;
    const controller = new AbortController();
    request.current = controller;
    setBusy(index);
    try {
      return await pickWorkspaceDirectory(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) {
        setNotice({ type: 'error', message: directoryError(error) });
      }
      return null;
    } finally {
      setBusy(null);
    }
  };

  // 写入成功后仍保留当前来源，下一次保存使用最新版本或同一个文件句柄。
  const save = async (values: BotFields[]): Promise<void> => {
    if (!file || !changed.length || busy !== null) return;
    setBusy('save');
    try {
      const saved = await persist(file, values);
      setFile(saved);
      reset();
      setNotice({ type: 'success', message: `已保存到 ${file.name}，单独启动的 Bot 需重启后生效。` });
    } catch (error) {
      setNotice({ type: 'error', message: saveError(error, file.source) });
    } finally {
      setBusy(null);
    }
  };

  return { file, revision, changed, busy, notice, loadRepository, open, edit, reset, choose, save };
};
