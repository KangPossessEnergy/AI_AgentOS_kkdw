import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { spawn, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';

import { buildBotPrompt } from '../src/core/bot-registry.js';
import { extractResourceKeys } from '../src/im/message-parser.js';

const check = fileURLToPath(new URL('../src/cli/verify-node.sh', import.meta.url));
const developer = { id: 'developer1', role: '开发工程师', systemPrompt: '开发工程师', skills: [] };

test('富文本附件按当前语言和原消息顺序提取', () => {
  const post = {
    content: [
      [{ tag: 'img', image_key: 'one' }],
      [
        { tag: 'text', text: '说明' },
        { tag: 'img', image_key: 'two' },
      ],
    ],
  };
  for (const body of [post, { zh_cn: post }, { en_us: post }, { zh_cn: post, en_us: post }]) {
    assert.deepEqual(
      extractResourceKeys('post', JSON.stringify(body)).map((r) => r.key),
      ['one', 'two'],
    );
  }
});

test('开发任务去除重复角色并保留全量验收，其他角色维持自己的交付约定', () => {
  const prompt = buildBotPrompt(developer, '修复页面');
  assert.equal(prompt.split(developer.role).length, 2);
  assert.match(prompt, /最终版本完整执行/);
  assert.match(prompt, /原始退出码/);
  assert.ok(prompt.endsWith('当前任务：修复页面'));
  if (process.platform !== 'win32') assert.ok(prompt.includes(check));
  const product = buildBotPrompt(
    { ...developer, id: 'product', skills: ['grill-me', 'to-spec'], systemPrompt: '需要完整说明' },
    '整理',
  );
  assert.doesNotMatch(product, /verify-node/);
  assert.match(product, /需要完整说明/);
  assert.match(product, /request_spec_approval/);
});

test(
  '同一脚本不可重入，失败后允许重跑，传递原参数和原始退出码',
  {
    skip:
      process.platform !== 'darwin' &&
      (process.platform !== 'linux' || spawnSync('flock', ['--version']).status !== 0),
    timeout: 10000,
  },
  async (context) => {
    const cwd = await mkdtemp(join(tmpdir(), 'agent-os-check-'));
    context.after(() => rm(cwd, { recursive: true, force: true }));
    const script = join(cwd, '带 空格.cjs');
    const contents = `
    console.log(process.argv[2]);
    if (process.argv[2] === 'wait') process.stdin.resume();
    process.exitCode = 7;
  `;
    await writeFile(script, contents);
    const child = spawn('sh', [check, script, 'wait'], { cwd });
    context.after(() => {
      if (child.exitCode === null) child.kill();
    });
    const closed = once(child, 'close');
    const started = await Promise.race([once(child.stdout, 'data'), closed]);
    assert.equal(String(started[0]).trim(), 'wait');
    const invoke = () =>
      spawnSync('sh', [check, script, 'a $HOME ; b'], { cwd, encoding: 'utf8', timeout: 2000 });
    const duplicate = invoke();
    assert.equal(duplicate.status, 75);
    assert.equal(duplicate.stdout, '');
    child.stdin.end();
    assert.equal((await closed)[0], 7);
    const retry = invoke();
    assert.equal(retry.status, 7);
    assert.equal(retry.stdout.trim(), 'a $HOME ; b');
    assert.equal(await readFile(script, 'utf8'), contents);
  },
);
