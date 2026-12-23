/**
 * 在独立临时目录验证 Bot 配置的原子保存与文件保护。
 * @author Codex
 * @date 2026-12-23
 */
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test, type TestContext } from 'node:test';
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, stat, symlink, writeFile } from 'node:fs/promises';

import { readBotDocument, updateBotDocument } from './bot-config-store';

const SOURCE = `{
  "teamLeader": "dev",
  "extension": 9007199254740993123,
  "bots": [
    {"id":"dev","defaultCli":"codex","workspace":"../old","role":"开发","appSecretEnv":"APP_SECRET"},
    {"id":"qa","defaultCli":"claude","role":"测试","enabled":false,"skills":["a", "b"]}
  ]
}
`.replaceAll('\n', '\r\n');
const VERSION = createHash('sha256').update(SOURCE).digest('hex');
const CHANGE = [{ id: 'dev', workspace: '../new' }];

/** 每个测试只访问本次创建的临时文件。 */
const fixture = async (context: TestContext): Promise<{ root: string; folder: string; path: string }> => {
  const root = await mkdtemp(join(tmpdir(), 'agent-os-bot-store-'));
  context.after(() => rm(root, { recursive: true, force: true }));
  const folder = join(root, 'config');
  const path = join(folder, 'bots.json');
  await mkdir(folder);
  await writeFile(path, SOURCE);
  return { root, folder, path };
};

test('按 Bot 标识局部修改，原样保留长整数、换行、其他配置和文件权限', async (context) => {
  const { folder, path } = await fixture(context);
  await chmod(path, 0o640);
  const before = await stat(path);
  const original = await readBotDocument(path);
  assert.equal(original.version, VERSION);
  assert.equal(original.text, SOURCE);
  const next = await updateBotDocument(path, original.version, [
    { id: 'qa', defaultCli: 'codex' },
    { id: 'dev', workspace: '  D:\\仓库\\项目  ' },
  ]);
  const expected = SOURCE.replace('"claude"', '"codex"').replace(
    '"../old"',
    JSON.stringify('D:\\仓库\\项目'),
  );
  assert.equal(await readFile(path, 'utf8'), expected);
  assert.equal(next.version, createHash('sha256').update(expected).digest('hex'));
  assert.deepEqual(await readBotDocument(path), next);
  const after = await stat(path);
  assert.equal(after.mode, before.mode);
  assert.notEqual(after.ino, before.ino);
  assert.deepEqual(await readdir(folder), ['bots.json']);
});

test('选择其他文件只写回对应文件，按当前版本继续编辑', async (context) => {
  const { root, path } = await fixture(context);
  const selected = join(root, '另一份配置.JSON');
  await writeFile(selected, SOURCE);
  const next = await updateBotDocument(selected, VERSION, [
    { id: 'qa', role: '新角色', systemPrompt: '提示' },
  ]);
  const saved = await updateBotDocument(selected, next.version, [{ id: 'qa', workspace: '/其他主机/项目' }]);
  assert.deepEqual(saved.bots[1], {
    id: 'qa',
    role: '新角色',
    systemPrompt: '提示',
    defaultCli: 'claude',
    enabled: false,
    workspace: '/其他主机/项目',
  });
  assert.equal(await readFile(path, 'utf8'), SOURCE);
  assert.deepEqual(await readBotDocument(selected), saved);
});

test('未知成员、重复成员、越权字段和无效值不会触发部分写入', async (context) => {
  const { folder, path } = await fixture(context);
  for (const change of [
    { id: 'missing', workspace: '../missing' },
    { id: 'dev', workspace: '../duplicate' },
    { id: 'qa', appSecretEnv: 'OTHER' },
    { id: 'qa', role: '  ' },
    { id: 'qa', workspace: ' ' },
  ]) {
    await assert.rejects(updateBotDocument(path, VERSION, [...CHANGE, change]), { code: 'EINVAL' });
  }
  assert.equal(await readFile(path, 'utf8'), SOURCE);
  assert.deepEqual(await readdir(folder), ['bots.json']);
});

test('原文件被外部编辑或同时保存时拒绝覆盖', async (context) => {
  const { folder, path } = await fixture(context);
  await writeFile(path, SOURCE + ' ');
  await assert.rejects(updateBotDocument(path, VERSION, CHANGE), { code: 'ESTALE' });
  assert.equal(await readFile(path, 'utf8'), SOURCE + ' ');

  await writeFile(path, SOURCE);
  const results = await Promise.allSettled([
    updateBotDocument(path, VERSION, CHANGE),
    updateBotDocument(path, VERSION, [{ id: 'qa', role: '另一项修改' }]),
  ]);
  const success = results.find((item) => item.status === 'fulfilled');
  const failure = results.find((item) => item.status === 'rejected');
  assert.ok(success && failure);
  assert.equal(failure.reason.code, 'ESTALE');
  assert.deepEqual(await readBotDocument(path), success.value);
  assert.deepEqual(await readdir(folder), ['bots.json']);
});

test('缺失文件、非 JSON 文件、目录及损坏的 UTF-8 或 JSON 分别报错', async (context) => {
  const { folder, path } = await fixture(context);
  const directory = join(folder, 'folder.json');
  const other = join(folder, 'bots.txt');
  await mkdir(directory);
  await writeFile(other, SOURCE);
  await assert.rejects(readBotDocument(join(folder, 'absent.json')), { code: 'ENOENT' });
  await assert.rejects(readBotDocument(directory), { code: 'EINVAL' });
  await assert.rejects(readBotDocument(other), { code: 'EINVAL' });
  const corrupt = Buffer.from(SOURCE);
  corrupt[corrupt.indexOf('APP_SECRET')] = 0xff;
  for (const content of [corrupt, '\ufeff' + SOURCE, '{', SOURCE.replace('"qa"', '"dev"')]) {
    await writeFile(path, content);
    await assert.rejects(readBotDocument(path), { code: 'EINVAL' });
  }
});

test('原配置只读时不利用目录的写权限替换文件', { skip: process.platform === 'win32' }, async (context) => {
  const { path } = await fixture(context);
  await chmod(path, 0o444);
  await assert.rejects(updateBotDocument(path, VERSION, CHANGE), { code: 'EACCES' });
  assert.equal(await readFile(path, 'utf8'), SOURCE);
});

test('配置文件或其所在目录是符号链接时拒绝读写', { skip: process.platform === 'win32' }, async (context) => {
  const { root, folder, path } = await fixture(context);
  const link = join(folder, 'link.json');
  const parent = join(root, 'alias');
  await symlink(path, link);
  await symlink(folder, parent);
  for (const target of [link, join(parent, 'bots.json')]) {
    await assert.rejects(readBotDocument(target), { code: 'EINVAL' });
    await assert.rejects(updateBotDocument(target, VERSION, CHANGE), { code: 'EINVAL' });
  }
  assert.equal(await readFile(path, 'utf8'), SOURCE);
});
