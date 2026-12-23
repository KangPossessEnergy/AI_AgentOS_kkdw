/**
 * Bot 配置摘要、文件选择及保存请求。
 * @author Codex
 * @date 2026-12-23
 */
import { get, post } from '@/utils/http';
import {
  repositoryConfigSchema,
  selectedConfigSchema,
  type BotChange,
  type SelectedConfig,
  type RepositoryConfig,
} from '@/utils/bot-config';

const HEADERS = { 'X-Agent-OS-Config': 'bot' };

/**
 * 单独读取当前仓库的 Bot 配置摘要，不依赖看板数据源或定时任务文件。
 * @param signal - 切换文件或离开页面时停止等待本次读取。
 * @returns 仓库配置版本和各个 Bot 的工作区信息。
 */
export const getRepositoryConfig = async (signal: AbortSignal): Promise<RepositoryConfig> => {
  const { data } = await get<unknown>('/api/dashboard/bot-config', undefined, {
    signal,
    allowMissingCodeWith: 'bots',
  });
  return repositoryConfigSchema.parse(data);
};

/**
 * 请本机服务弹出系统文件夹选择器。浏览器自身只能拿到文件夹名称，无法回填完整工作区路径。
 * @param signal - 离开配置页时取消等待。
 * @returns 用户确认的本机目录，取消选择时返回 null。
 */
export const pickWorkspaceDirectory = async (signal: AbortSignal): Promise<string | null> => {
  const { data } = await get<{ path: unknown }>('/api/dashboard/workspace-directory', undefined, {
    signal,
    timeout: 125_000,
    headers: { 'X-Agent-OS-Dialog': 'workspace' },
    allowMissingCodeWith: 'path',
  });
  if (data.path === null) return null;
  if (typeof data.path !== 'string' || !data.path.trim()) throw new Error('工作区路径格式不正确');
  return data.path;
};

/**
 * 只提交修改过的字段和仓库文件版本，不传配置文件路径。
 * @returns 服务端完成写入后生成的新摘要。
 */
export const saveRepositoryConfig = async (
  version: string,
  changes: BotChange[],
): Promise<RepositoryConfig> => {
  const { data } = await post<unknown>(
    '/api/bot-config/save',
    { version, changes },
    {
      headers: HEADERS,
      allowMissingCodeWith: 'bots',
    },
  );
  return repositoryConfigSchema.parse(data);
};

/**
 * 浏览器无法提供可写文件句柄时，通过本机系统对话框选择 JSON。
 * @returns 当前文件的可编辑字段和临时标识，取消时为 null。
 */
export const selectSystemFile = async (signal: AbortSignal): Promise<SelectedConfig | null> => {
  const { data } = await post<{ selected: unknown }>(
    '/api/bot-config/open-file',
    {},
    {
      signal,
      timeout: 125_000,
      headers: HEADERS,
      allowMissingCodeWith: 'selected',
    },
  );
  return selectedConfigSchema.nullable().parse(data.selected);
};

/** 只使用系统选择器返回的文件标识，标识失效时不回退到当前仓库。 */
export const saveSystemFile = async (file: SelectedConfig, changes: BotChange[]): Promise<SelectedConfig> => {
  const { token, version } = file;
  const { data } = await post<{ selected: unknown }>(
    '/api/bot-config/save-file',
    { token, version, changes },
    {
      headers: HEADERS,
      allowMissingCodeWith: 'selected',
    },
  );
  return selectedConfigSchema.parse(data.selected);
};
