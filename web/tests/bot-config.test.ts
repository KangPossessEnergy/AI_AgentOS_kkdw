/**
 * 验证本地 Bot 配置的字段回显、目录选择和保存，样本只存在于测试进程中。
 * @author Codex
 * @date 2026-12-23
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { act, renderHook, waitFor } from '@testing-library/react';

import { installBrowser } from './browser';
import { client } from '../src/services/client';
import { useBotConfig } from '../src/pages/BotConfig/hooks/use-bot-config';
import { changedFields, parseBots, serializeBots, type RepositoryConfig } from '../src/utils/bot-config';

const SOURCE = `{
  "teamLeader": "dev",
  "extension": 9007199254740993123,
  "bots": [
    {
      "id": "dev",
      "workspace": "../source",
      "appIdEnv": "APP_ID",
      "appSecretEnv": "APP_SECRET",
      "defaultCli": "codex",
      "role": "开发工程师",
      "skills": ["a", "b"]
    },
    {
      "id": "qa",
      "enabled": false,
      "defaultCli": "claude",
      "role": "测试工程师"
    }
  ]
}
`.replaceAll('\n', '\r\n');

// 模拟看板接口，只保留可供默认表单编辑的配置和简短角色名。
const summary = (text: string): RepositoryConfig => ({
  version: createHash('sha256').update(text).digest('hex'),
  bots: parseBots(text).map(({ id, role, workspace, defaultCli, enabled }) => ({
    id,
    role: role.split('，')[0],
    workspace,
    defaultCli,
    enabled,
  })),
});

test('逐个回显 Bot，修改已有路径只替换目标值，保留原有格式与长整数', () => {
  const bots = parseBots(SOURCE);
  assert.deepEqual(bots, [
    { id: 'dev', workspace: '../source', defaultCli: 'codex', role: '开发工程师' },
    { id: 'qa', enabled: false, defaultCli: 'claude', role: '测试工程师' },
  ]);
  const file = { text: SOURCE, bots };
  const [dev, qa] = bots;
  const workspace = '/代码仓库/本地 "项目"';
  const saved = serializeBots(file, [{ ...dev, workspace: ' ' + workspace + ' ' }, qa]);
  assert.equal(saved, SOURCE.replace('"../source"', JSON.stringify(workspace)));
  assert.equal(serializeBots(file, bots), SOURCE);
  assert.equal(dev.workspace, '../source');
  assert.deepEqual(changedFields(qa, { ...qa, workspace: '', systemPrompt: '' }), {});
});

test('批量修改引擎、角色、提示词和缺省工作区，保留停用状态与其他设置', () => {
  const bots = parseBots(SOURCE);
  const values = [
    { ...bots[0], role: '新角色', systemPrompt: '先检查\n再实现' },
    { ...bots[1], workspace: 'D:\\代码\\项目', defaultCli: 'codex' as const },
  ];
  const next = serializeBots({ bots, text: SOURCE }, values);
  assert.deepEqual(parseBots(next), values);
  assert.match(next, /"skills": \["a", "b"\]/);
  assert.doesNotMatch(next, /(?<!\r)\n/);
  assert.ok(next.includes('"appSecretEnv": "APP_SECRET"'));
});

test('结构错误、重复标识或重复字段禁止编辑，错误提示不包含文件原文', () => {
  assert.throws(() => parseBots('{"private": value}'), /^Error: 无法解析 JSON，请检查文件格式。$/);
  for (const value of ['{}', '{"bots":[]}', SOURCE.replace('"codex"', '"unknown"')]) {
    assert.throws(() => parseBots(value), /无法识别/);
  }
  assert.throws(() => parseBots(SOURCE.replace('"qa"', '"dev"')), /标识重复/);
  assert.throws(
    () => parseBots(SOURCE.replace('"workspace":', '"workspace":"old","workspace":')),
    /重名字段/,
  );
});

// 用浏览器内存文件模拟手动选择，记录最终提交到原文件的内容。
const selectBrowserFile = (text: string, name = 'bots.json'): { text: string } => {
  const disk = { text };
  let staged = '';
  const handle = {
    getFile: async (): Promise<File> => new File([disk.text], name),
    createWritable: async () => ({
      write: async (next: string): Promise<void> => {
        staged = next;
      },
      close: async (): Promise<void> => {
        disk.text = staged;
      },
    }),
  };
  Object.assign(window, { showOpenFilePicker: async () => [handle] });
  return disk;
};

test('选择目录只请求本机选择器，取消不覆盖输入，保存冲突和选错文件不清空草稿', async (context) => {
  installBrowser(context);
  const original = client.defaults.adapter;
  context.after(() => {
    client.defaults.adapter = original;
  });
  const disk = selectBrowserFile(SOURCE);
  let selected: string | null = '/项目';
  client.defaults.adapter = async (config) => {
    assert.equal(config.method, 'get');
    if (config.url === '/api/dashboard/bot-config') {
      return { config, status: 200, headers: {}, statusText: 'OK', data: summary(SOURCE) };
    }
    assert.equal(config.url, '/api/dashboard/workspace-directory');
    assert.equal(config.headers.get('X-Agent-OS-Dialog'), 'workspace');
    assert.equal(config.params, undefined);
    assert.equal(config.data, undefined);
    return { config, status: 200, headers: {}, statusText: 'OK', data: { path: selected } };
  };
  const { result } = renderHook(useBotConfig);
  await act(async () => result.current.open());
  const current = result.current.file;
  assert.ok(current);
  const values = structuredClone(current.bots);
  await act(async () => {
    const path = await result.current.choose(1);
    assert.equal(path, selected);
    if (path) values[1].workspace = path;
    result.current.edit(values);
  });
  assert.deepEqual(result.current.changed, [1]);
  selected = null;
  await act(async () => {
    assert.equal(await result.current.choose(0), null);
  });
  selectBrowserFile('{}', 'unrelated.json');
  await act(async () => result.current.open());
  assert.equal(result.current.file, current);
  assert.match(result.current.notice?.message ?? '', /无法识别/);
  disk.text = '{}';
  await act(async () => result.current.save(values));
  assert.match(result.current.notice?.message ?? '', /已被修改/);
  assert.deepEqual(result.current.changed, [1]);
  assert.equal(result.current.file, current);
  assert.equal(localStorage.length, 0);
  act(() => result.current.reset());
  assert.deepEqual(result.current.changed, []);
});

test('进入即回显仓库工作区，无须唤起文件选择器，切回仓库会重新读取', async (context) => {
  installBrowser(context);
  const original = client.defaults.adapter;
  context.after(() => {
    client.defaults.adapter = original;
  });
  const picker = context.mock.fn();
  Object.assign(window, { showOpenFilePicker: picker });
  let source = SOURCE;
  client.defaults.adapter = async (config) => {
    assert.equal(config.url, '/api/dashboard/bot-config');
    assert.equal(config.method, 'get');
    assert.equal(config.params, undefined);
    return { config, status: 200, statusText: 'OK', headers: {}, data: summary(source) };
  };
  const { result } = renderHook(useBotConfig);
  await waitFor(() => assert.equal(result.current.file?.source, 'repository'));
  assert.equal(result.current.file?.name, 'config/bots.json');
  assert.equal(picker.mock.callCount(), 0);
  assert.deepEqual(
    result.current.file?.bots.map((bot) => bot.workspace),
    ['../source', undefined],
  );
  selectBrowserFile(SOURCE.replace('../source', '../other'));
  await act(async () => result.current.open());
  const selected = result.current.file;
  assert.equal(selected?.source, 'selected');
  assert.equal(selected?.bots[0].workspace, '../other');
  source = SOURCE.replace('../source', '../updated');
  await act(async () => result.current.loadRepository());
  assert.equal(result.current.file?.source, 'repository');
  assert.equal(result.current.file?.bots[0].workspace, '../updated');
});

test('仓库配置缺失时可选择本地文件，迟到的读取结果不能覆盖新文件', async (context) => {
  installBrowser(context);
  const original = client.defaults.adapter;
  context.after(() => {
    client.defaults.adapter = original;
  });
  client.defaults.adapter = async () => {
    throw { isAxiosError: true, response: { status: 404 } };
  };
  const { result } = renderHook(useBotConfig);
  await waitFor(() => assert.match(result.current.notice?.message ?? '', /没有 config\/bots.json/));
  const missing = result.current.file;
  assert.equal(missing, undefined);

  let finish = (): void => assert.fail('没有收到仓库读取请求');
  client.defaults.adapter = (config) =>
    new Promise((resolve) => {
      finish = () => resolve({ config, status: 200, statusText: 'OK', headers: {}, data: summary(SOURCE) });
    });
  act(() => {
    void result.current.loadRepository();
  });
  assert.equal(result.current.busy, 'repository');
  selectBrowserFile(SOURCE, 'other.json');
  await act(async () => result.current.open());
  await act(async () => finish());
  assert.equal(result.current.file?.name, 'other.json');
  assert.equal(result.current.notice, undefined);
  assert.equal(result.current.busy, null);
});

test('当前仓库直接保存差异，连续保存使用最新版本，选中同名文件后只写对应文件', async (context) => {
  installBrowser(context);
  const original = client.defaults.adapter;
  context.after(() => {
    client.defaults.adapter = original;
  });
  const picker = context.mock.fn();
  Object.assign(window, { showOpenFilePicker: picker });
  const requests: unknown[] = [];
  let current = SOURCE;
  client.defaults.adapter = async (config) => {
    if (config.method === 'post') {
      assert.equal(config.url, '/api/bot-config/save');
      assert.equal(config.headers.get('X-Agent-OS-Config'), 'bot');
      const body = JSON.parse(config.data);
      requests.push(body);
      current = SOURCE.replace('../source', body.changes[0].workspace);
    }
    return { config, status: 200, statusText: 'OK', headers: {}, data: summary(current) };
  };
  const { result } = renderHook(useBotConfig);
  await waitFor(() => assert.equal(result.current.file?.source, 'repository'));

  // 使用同一份表单操作分别触发仓库和手选文件的保存。
  const save = async (workspace: string): Promise<void> => {
    const draft = structuredClone(result.current.file!.bots);
    draft[0].workspace = workspace;
    act(() => result.current.edit(draft));
    await act(async () => result.current.save(draft));
    assert.equal(result.current.notice?.type, 'success');
    assert.deepEqual(result.current.changed, []);
  };
  for (const workspace of ['/新仓库', '../second']) {
    const { version } = summary(current);
    await save(workspace);
    assert.equal(result.current.file?.source, 'repository');
    assert.equal(result.current.file?.bots[0].workspace, workspace);
    assert.deepEqual(requests.at(-1), { version, changes: [{ id: 'dev', workspace }] });
  }
  assert.equal(picker.mock.callCount(), 0);
  const selected = selectBrowserFile(current);
  await act(async () => result.current.open());
  await save('/其他仓库');
  assert.equal(selected.text, SOURCE.replace('../source', '/其他仓库'));
  assert.equal(current, SOURCE.replace('../source', '../second'));
  assert.equal(requests.length, 2);
});

test('浏览器不支持文件句柄时由本机选择器绑定保存目标，授权失效不回退到仓库', async (context) => {
  installBrowser(context);
  const original = client.defaults.adapter;
  context.after(() => {
    client.defaults.adapter = original;
  });
  const token = randomUUID();
  const calls: string[] = [];
  let selected = { name: 'bots.json', token, ...summary(SOURCE) };
  client.defaults.adapter = async (config) => {
    const url = config.url!;
    calls.push(url);
    const response = { config, status: 200, statusText: 'OK', headers: {} };
    if (config.method === 'get') return { ...response, data: summary(SOURCE) };
    if (url === '/api/bot-config/open-file') return { ...response, data: { selected } };
    if (calls.length > 3) throw { isAxiosError: true, response: { status: 403 } };
    assert.deepEqual(JSON.parse(config.data), {
      token,
      version: selected.version,
      changes: [{ id: 'qa', workspace: '../local' }],
    });
    selected = {
      ...selected,
      ...summary(SOURCE.replace('"id": "qa"', '"id": "qa", "workspace":"../local"')),
    };
    return { ...response, data: { selected } };
  };
  const { result } = renderHook(useBotConfig);
  await waitFor(() => assert.equal(result.current.file?.source, 'repository'));
  await act(async () => result.current.open());
  assert.equal(result.current.file?.source, 'system');
  for (const workspace of ['../local', '../other']) {
    const draft = structuredClone(selected.bots);
    draft[1].workspace = workspace;
    act(() => result.current.edit(draft));
    await act(async () => result.current.save(draft));
    assert.equal(result.current.file?.bots[1].workspace, '../local');
  }
  assert.deepEqual(result.current.changed, [1]);
  assert.match(result.current.notice?.message ?? '', /授权已失效/);
  assert.deepEqual(calls, [
    '/api/dashboard/bot-config',
    '/api/bot-config/open-file',
    '/api/bot-config/save-file',
    '/api/bot-config/save-file',
  ]);
});

test('仓库保存冲突时保留工作区草稿，不触发文件选择器', async (context) => {
  installBrowser(context);
  const original = client.defaults.adapter;
  context.after(() => {
    client.defaults.adapter = original;
  });
  const picker = context.mock.fn();
  Object.assign(window, { showOpenFilePicker: picker });
  client.defaults.adapter = async (config) => {
    if (config.method === 'post') throw { isAxiosError: true, response: { status: 409 } };
    return { config, status: 200, statusText: 'OK', headers: {}, data: summary(SOURCE) };
  };
  const { result } = renderHook(useBotConfig);
  await waitFor(() => assert.equal(result.current.file?.source, 'repository'));
  const draft = summary(SOURCE).bots;
  draft[0].workspace = '/新仓库';
  act(() => result.current.edit(draft));
  await act(async () => result.current.save(draft));
  assert.match(result.current.notice?.message ?? '', /仓库配置已被修改/);
  assert.deepEqual(result.current.changed, [0]);
  assert.equal(picker.mock.callCount(), 0);
});
