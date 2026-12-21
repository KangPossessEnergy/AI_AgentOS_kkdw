/**
 * Umi 运行时入口，统一中文区域、暖色主题和页面渲染失败时的提示。
 * @author Codex
 * @date 2026-12-21
 */
import zhCN from 'antd/locale/zh_CN';
import { Alert, ConfigProvider } from 'antd';
import { createElement, type ReactNode } from 'react';

const THEME = {
  token: {
    colorPrimary: '#ec6528',
    colorText: '#332b25',
    colorBorder: '#e4dbcf',
    borderRadius: 10,
  },
};

/**
 * 为整个路由树提供相同的组件配置。界面渲染失败时提供重新加载入口，避免展示异常堆栈。
 * @param container - Umi 创建的路由树。
 * @returns 由主题和错误边界包裹的应用。请求失败仍由对应页面处理。
 */
export const rootContainer = (container: ReactNode): ReactNode => {
  document.documentElement.lang = 'zh-CN';
  const content = createElement(Alert.ErrorBoundary, {
    message: '页面加载失败',
    description: createElement('button', { type: 'button', className: 'link', onClick: () => location.reload() }, '重新加载'),
  }, container);
  return createElement(ConfigProvider, { locale: zhCN, theme: THEME, button: { autoInsertSpace: false } }, content);
};
