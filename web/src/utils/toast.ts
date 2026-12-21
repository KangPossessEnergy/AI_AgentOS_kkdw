/**
 * 共享加载提示，关闭时保留其他业务消息。
 * @author Codex
 * @date 2026-12-21
 */
import { message } from 'antd';

const LOADING_KEY = 'agent-os.loading';

export const loadingPop = {
  // 共用消息键，避免重复打开时叠加多个加载提示。
  loading: (): void => {
    void message.loading({ key: LOADING_KEY, content: '加载中', duration: 0 });
  },
  // 仅关闭本工具创建的提示。
  clear: (): void => {
    message.destroy(LOADING_KEY);
  },
};
