/**
 * 在内存中验证工作区目录和配置文件选择，不启动系统程序或读取真实仓库。
 * @author Codex
 * @date 2026-12-23
 */
import { Socket } from 'node:net';
import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { IncomingMessage, ServerResponse } from 'node:http';

import { createLocalAccess } from './local';
import { createWorkspaceDialog, selectSystemPath } from './workspace-directory';

const API = '/api/dashboard/workspace-directory';
const HOST = '127.0.0.1:4173';

// 强制测试传入模拟选择器，避免误用真实系统对话框。
const makeAccess = (
  platform: NodeJS.Platform,
  run: NonNullable<Parameters<typeof createWorkspaceDialog>[1]>,
): ReturnType<typeof createLocalAccess> =>
  createLocalAccess(new URL('file:///test/'), createWorkspaceDialog(platform, run));

// 在未连接的套接字上截获响应，允许测试调整来源、方法或模拟页面关闭。
const requestDialog = async (
  context: TestContext,
  access: ReturnType<typeof createLocalAccess>,
  prepare?: (req: IncomingMessage, res: ServerResponse) => void,
): Promise<{ status: number; body: unknown; response: ServerResponse }> => {
  const req = new IncomingMessage(new Socket());
  Object.defineProperty(req.socket, 'remoteAddress', { value: '127.0.0.1', configurable: true });
  req.headers = {
    host: HOST,
    origin: 'http://' + HOST,
    'sec-fetch-site': 'same-origin',
    'x-agent-os-dialog': 'workspace',
  };
  req.method = 'GET';
  req.url = API;
  const response = new ServerResponse(req);
  prepare?.(req, response);
  let body: unknown;
  context.mock.method(response, 'end', (chunk: string) => {
    body = JSON.parse(chunk);
    return response;
  });
  await access(req, response, assert.fail);
  return { status: response.statusCode, body, response };
};

test('本机同源 GET 还需专用请求头，拒绝路径、命令及请求体参数', async (context) => {
  const run = context.mock.fn(async () => ({ stdout: '' }));
  const access = makeAccess('darwin', run);
  const denied = [
    { origin: 'http://127.0.0.1:3000' },
    { host: 'another.example' },
    { 'sec-fetch-site': 'cross-site' },
    { 'x-agent-os-dialog': undefined },
    { 'x-agent-os-dialog': 'other' },
  ];
  for (const headers of denied) {
    const result = await requestDialog(context, access, (req) => Object.assign(req.headers, headers));
    assert.equal(result.status, 403);
  }
  const remote = await requestDialog(context, access, (req) => {
    Object.defineProperty(req.socket, 'remoteAddress', { value: '192.0.2.1' });
  });
  assert.equal(remote.status, 403);
  const post = await requestDialog(context, access, (req) => {
    req.method = 'POST';
  });
  assert.equal(post.status, 405);
  assert.equal(post.response.getHeader('Allow'), 'GET');
  const query = await requestDialog(context, access, (req) => {
    req.url += '?path=/somewhere&command=ignored';
  });
  assert.equal(query.status, 400);
  const withBody = await requestDialog(context, access, (req) => {
    req.headers['content-length'] = '32';
  });
  assert.equal(withBody.status, 400);
  assert.equal(run.mock.callCount(), 0);
});

test('使用固定的系统选择器，用户确认后只返回所选绝对路径', async (context) => {
  const cases = [
    ['darwin', '/usr/bin/osascript', '/项目/代码 仓库/\n', '/项目/代码 仓库'],
    ['darwin', '/usr/bin/osascript', '/\n', '/'],
    ['linux', '/usr/bin/zenity', '/project/demo\n', '/project/demo'],
    ['win32', 'powershell.exe', 'D:\\项目\\代码 仓库', 'D:\\项目\\代码 仓库'],
  ] as const;
  for (const [platform, executable, stdout, path] of cases) {
    const access = makeAccess(platform, async (file, args, options) => {
      assert.ok(file.endsWith(executable));
      assert.equal(options.shell, false);
      assert.equal(options.timeout, 120_000);
      assert.match(args.join(' '), /choose folder|--directory|FolderBrowserDialog/);
      return { stdout };
    });
    const result = await requestDialog(context, access);
    assert.equal(result.status, 200);
    assert.deepEqual(result.body, { path });
    assert.equal(result.response.getHeader('Cache-Control'), 'no-store');
    assert.equal(result.response.getHeader('Cross-Origin-Resource-Policy'), 'same-origin');
  }
});

test('各平台取消选择都返回空路径，图形界面启动失败不能当作取消', async (context) => {
  for (const platform of ['darwin', 'linux', 'win32'] as const) {
    const access = makeAccess(platform, async () => {
      if (platform === 'linux') throw Object.assign(new Error('取消'), { code: 1, stderr: '' });
      return { stdout: platform === 'darwin' ? '\n' : '' };
    });
    const result = await requestDialog(context, access);
    assert.equal(result.status, 200);
    assert.deepEqual(result.body, { path: null });
  }
  const failed = makeAccess('linux', async () => {
    throw Object.assign(new Error('图形界面不可用'), { code: 1, stderr: '无法连接' });
  });
  assert.equal((await requestDialog(context, failed)).status, 500);
});

test('选择器不可用、超时和异常只返回固定提示，拒绝相对路径与多行输出', async (context) => {
  const unavailable = context.mock.fn(async () => ({ stdout: '' }));
  assert.equal((await requestDialog(context, makeAccess('aix', unavailable))).status, 501);
  assert.equal(unavailable.mock.callCount(), 0);
  for (const [error, status] of [
    [{ code: 'ENOENT' }, 501],
    [{ killed: true }, 504],
    [{}, 500],
  ] as const) {
    const access = makeAccess('darwin', async () => {
      throw Object.assign(new Error('private/path'), error);
    });
    const result = await requestDialog(context, access);
    assert.equal(result.status, status);
    assert.doesNotMatch(JSON.stringify(result.body), /private|path|osascript/);
  }
  for (const stdout of ['relative', '/private\n/other\n']) {
    const result = await requestDialog(
      context,
      makeAccess('linux', async () => ({ stdout })),
    );
    assert.equal(result.status, 500);
    assert.doesNotMatch(JSON.stringify(result.body), /private|relative/);
  }
});

test('并发请求不重复弹框，关闭页面会中断等待并允许再次选择', async (context) => {
  let closePage = (): void => assert.fail('未建立请求');
  let calls = 0;
  const access = makeAccess('darwin', async (_file, _args, { signal }) => {
    calls++;
    if (calls > 1) return { stdout: '/repo/\n' };
    assert.ok(signal);
    return new Promise<never>((_, reject) => {
      signal.addEventListener('abort', () => reject(new Error('页面已关闭')), { once: true });
    });
  });
  const first = requestDialog(context, access, (_, response) => {
    closePage = () => response.emit('close');
  });
  assert.equal((await requestDialog(context, access)).status, 409);
  assert.equal(calls, 1);
  closePage();
  assert.equal((await first).body, undefined);
  assert.deepEqual((await requestDialog(context, access)).body, { path: '/repo' });
  assert.equal(calls, 2);
});

test('配置选择器仅允许打开已有的单个 JSON 文件，路径不会拼入程序参数', async (context) => {
  const cases = [
    ['darwin', '/usr/bin/osascript', /choose file of type \{"public.json"\}/, '/项目/本地 配置.json'],
    ['linux', '/usr/bin/zenity', /--file-filter=JSON \| \*\.json/, '/project/local.JSON'],
    ['win32', 'powershell.exe', /OpenFileDialog[\s\S]+CheckFileExists = \$true/, 'D:\\代码\\本地配置.json'],
  ] as const;
  for (const [platform, executable, filter, file] of cases) {
    const signal = new AbortController().signal;
    const exists = context.mock.fn(async (path: string) => path === file);
    const path = await selectSystemPath(
      'config',
      signal,
      platform,
      async (program, args, options) => {
        assert.ok(program.endsWith(executable));
        assert.equal(options.signal, signal);
        assert.equal(options.timeout, 120_000);
        assert.equal(options.shell, false);
        assert.match(args.join(' '), filter);
        assert.doesNotMatch(
          args.join(' '),
          /--directory|--multiple|--save|FolderBrowserDialog|choose folder/,
        );
        assert.ok(!args.join(' ').includes(file));
        return { stdout: file + '\n' };
      },
      exists,
    );
    assert.equal(path, file);
    assert.equal(exists.mock.callCount(), 1);
  }
});

test('取消选择不检查文件，拒绝多个路径、其他扩展名、相对路径和非普通文件', async (context) => {
  const signal = new AbortController().signal;
  const rejectFile = context.mock.fn(async () => false);
  for (const platform of ['darwin', 'linux', 'win32'] as const) {
    const path = await selectSystemPath(
      'config',
      signal,
      platform,
      async () => {
        if (platform === 'linux') throw Object.assign(new Error('取消'), { code: 1, stderr: '' });
        return { stdout: '' };
      },
      rejectFile,
    );
    assert.equal(path, null);
  }
  for (const stdout of ['/a.json\n/b.json\n', '/config/.env', 'relative.json', '/a.json.bak']) {
    await assert.rejects(selectSystemPath('config', signal, 'darwin', async () => ({ stdout }), rejectFile));
  }
  assert.equal(rejectFile.mock.callCount(), 0);
  await assert.rejects(
    selectSystemPath('config', signal, 'darwin', async () => ({ stdout: '/directory.json' }), rejectFile),
    /已有的 JSON 文件/,
  );
  assert.equal(rejectFile.mock.callCount(), 1);
});
