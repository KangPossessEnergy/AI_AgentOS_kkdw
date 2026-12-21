import zhCN from 'antd/locale/zh_CN';
import { ConfigProvider } from 'antd';
import { createElement, type ReactNode } from 'react';

const theme = {
  token: {
    colorPrimary: '#ec6528',
    colorText: '#332b25',
    colorBorder: '#e4dbcf',
    borderRadius: 10,
  },
};

// 路由页面、加载状态与弹窗共用中文区域设置和暖色主题。
export const rootContainer = (container: ReactNode): ReactNode => {
  document.documentElement.lang = 'zh-CN';
  return createElement(ConfigProvider, { locale: zhCN, theme, button: { autoInsertSpace: false } }, container);
};
