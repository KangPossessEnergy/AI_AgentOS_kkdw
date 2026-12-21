/**
 * 验证收藏、原生选择框和弹窗的可访问交互。
 * @author Codex
 * @date 2026-12-21
 */
import { test } from 'node:test';
import { createElement } from 'react';
import assert from 'node:assert/strict';
import { fireEvent, render } from '@testing-library/react';

import { installBrowser } from './browser';
import Modal from '../src/components/Modal';
import Select from '../src/components/Select';
import Favorite from '../src/components/Favorite';

// jsdom 尚未实现原生弹窗的开关，只模拟 open 状态，实际焦点交给组件处理。
const installDialog = (): void => {
  HTMLDialogElement.prototype.showModal = function (): void { this.open = true; };
  HTMLDialogElement.prototype.close = function (): void { this.open = false; };
};

test('点击收藏只通知一次，选中状态随上层数据更新', context => {
  installBrowser(context);
  const toggle = context.mock.fn();
  const view = render(createElement(Favorite, { saved: false, toggle }));
  const button = view.getByRole('button', { name: '收藏任务', pressed: false });
  fireEvent.click(button);
  assert.equal(toggle.mock.callCount(), 1);
  assert.equal(button.getAttribute('aria-pressed'), 'false');
  view.rerender(createElement(Favorite, { saved: true, toggle }));
  assert.equal(view.getByRole('button', { name: '取消收藏', pressed: true }), button);
});

test('原生选择框保留可访问名称和默认值，修改时回传选项标识', context => {
  installBrowser(context);
  const changes: string[] = [];
  const view = render(createElement(Select, {
    'aria-label': '执行智能体',
    defaultValue: 'product',
    onChange: event => changes.push(event.currentTarget.value),
  }, createElement('option', { value: 'dev' }, '开发工程师'), createElement('option', { value: 'product' }, '产品经理')));
  const select = view.getByRole('combobox', { name: '执行智能体' });
  assert.ok(view.getByRole('option', { name: '产品经理', selected: true }));
  fireEvent.change(select, { target: { value: 'dev' } });
  assert.deepEqual(changes, ['dev']);
});

test('弹窗打开后聚焦指定控件，只有遮罩、取消事件和关闭按钮请求关闭', context => {
  installBrowser(context);
  installDialog();
  const close = context.mock.fn();
  const view = render(createElement(Modal, {
    title: '任务详情',
    close,
    children: createElement('button', { 'data-focus': true }, '编辑'),
  }));
  const dialog = view.getByRole('dialog', { name: '任务详情' });
  const edit = view.getByRole('button', { name: '编辑' });
  assert.equal(dialog.hasAttribute('open'), true);
  assert.equal(document.activeElement, edit);

  fireEvent.click(edit);
  assert.equal(close.mock.callCount(), 0);
  fireEvent.click(dialog);
  assert.equal(close.mock.callCount(), 1);
  // Esc 会让浏览器发出 cancel，jsdom 中直接派发该事件。
  fireEvent(dialog, new Event('cancel', { cancelable: true }));
  assert.equal(close.mock.callCount(), 2);
  fireEvent.click(view.getByRole('button', { name: '关闭' }));
  assert.equal(close.mock.callCount(), 3);

  view.unmount();
  assert.equal(dialog.hasAttribute('open'), false);
});
