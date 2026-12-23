/**
 * 模拟浏览器文件句柄，验证配置读写及冲突保护，不访问真实仓库配置。
 * @author Codex
 * @date 2026-12-23
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { installBrowser } from './browser';
import { fileError, openFile, saveFile, supportsFilePicker } from '../src/pages/BotConfig/utils/file';

// 只有流关闭后才提交内容，便于模拟其他编辑器在写入期间改动原文件。
const createHandle = () => {
  const disk = { text: '{"bots":[]}', permission: 'granted' };
  let pending = '';
  const stream = {
    write: async (text: string): Promise<void> => {
      pending = text;
    },
    close: async (): Promise<void> => {
      disk.text = pending;
    },
    abort: async (): Promise<void> => {
      pending = '';
    },
  };
  const handle = {
    getFile: async (): Promise<File> => new File([disk.text], 'bots.json'),
    requestPermission: async (options: { mode: string }): Promise<string> => {
      assert.equal(options.mode, 'readwrite');
      return disk.permission;
    },
    createWritable: async () => stream,
  };
  Object.assign(window, { showOpenFilePicker: async () => [handle] });
  return { disk, stream, handle };
};

test('系统选择器返回文件原文，保存时只写入用户选中的文件', async (context) => {
  installBrowser(context);
  const { disk } = createHandle();
  assert.ok(supportsFilePicker());
  const file = await openFile();
  assert.equal(file.name, 'bots.json');
  assert.equal(file.text, disk.text);
  const next = '{"bots":[{"workspace":"../项目"}]}';
  await saveFile(file, next);
  assert.equal(disk.text, next);
});

test('拒绝授权或原文已被修改时不创建写入流', async (context) => {
  installBrowser(context);
  const { disk, handle } = createHandle();
  const writable = context.mock.method(handle, 'createWritable');
  const file = await openFile();
  disk.permission = 'denied';
  await assert.rejects(saveFile(file, '{}'), { name: 'NotAllowedError' });
  disk.permission = 'granted';
  disk.text += '\n';
  await assert.rejects(saveFile(file, '{}'), { name: 'ConflictError' });
  assert.equal(writable.mock.callCount(), 0);
});

test('暂存期间其他编辑器修改了文件，放弃写入并保留外部变更', async (context) => {
  installBrowser(context);
  const { disk, stream } = createHandle();
  const file = await openFile();
  const abort = context.mock.method(stream, 'abort');
  context.mock.method(stream, 'write', async () => {
    disk.text = '外部变更';
  });
  await assert.rejects(saveFile(file, '{}'), { name: 'ConflictError' });
  assert.equal(disk.text, '外部变更');
  assert.equal(abort.mock.callCount(), 1);
});

test('写入失败时保留原始错误，提示中不显示私有路径', async (context) => {
  installBrowser(context);
  const { disk, stream } = createHandle();
  const file = await openFile();
  const failure = new DOMException('/private/path', 'QuotaExceededError');
  context.mock.method(stream, 'write', async () => {
    throw failure;
  });
  context.mock.method(stream, 'abort', async () => {
    throw new Error('流已关闭');
  });
  await assert.rejects(saveFile(file, '{}'), failure);
  assert.equal(disk.text, file.text);
  assert.match(fileError(failure), /磁盘空间不足/);
  assert.doesNotMatch(fileError(new Error('/private/path')), /private/);
});

test('拒绝非 JSON 或无写入能力的浏览器句柄，不下载副本', async (context) => {
  installBrowser(context);
  assert.equal(supportsFilePicker(), false);
  const disk = { name: 'other.txt' };
  const handle = { getFile: async (): Promise<File> => new File(['{}'], disk.name) };
  Object.assign(window, { showOpenFilePicker: async () => [handle] });
  await assert.rejects(openFile(), { name: 'TypeMismatchError' });
  disk.name = 'bots.json';
  await assert.rejects(openFile(), { name: 'NotSupportedError' });
});
