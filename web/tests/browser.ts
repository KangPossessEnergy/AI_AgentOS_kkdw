/**
 * 为单个 React 测试准备独立的页面、存储与事件环境。
 * @author Codex
 * @date 2026-12-21
 */
import { JSDOM } from 'jsdom';
import type { TestContext } from 'node:test';
import { cleanup } from '@testing-library/react';

// 只替换当前测试所需的浏览器接口，保留 Node 自己的定时器和请求取消机制。
const BROWSER_KEYS = [
  'window', 'document', 'navigator', 'HTMLElement', 'HTMLDialogElement', 'Node',
  'Event', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'localStorage', 'getComputedStyle',
] as const;

/**
 * 创建不会加载远程资源的页面，结束时先卸载组件，再恢复进程原本的全局属性。
 * @param context - 当前测试，断言失败时也会执行清理。
 */
export const installBrowser = (context: TestContext): void => {
  const { window } = new JSDOM('<!doctype html><html lang="zh-CN"><body></body></html>', {
    url: 'http://127.0.0.1/',
  });
  const saved = BROWSER_KEYS.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);

  context.after(() => {
    cleanup();
    window.close();
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  });

  for (const key of BROWSER_KEYS) {
    Object.defineProperty(globalThis, key, { configurable: true, value: window[key] });
  }
};
