/**
 * 仅用内存中的虚构路径、命令、凭据和补丁检查活动详情。
 * @author Codex
 * @date 2026-12-21
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createRedactor } from '../src/core/bot-activity.js';
import { cleanDetails, type ActivityDetails } from '../src/core/activity-details.js';

const ROOT = '/work/demo';
const REDACT = createRedactor(['project-value']);

// 保持与单机器人写入端相同的两层脱敏。
const clean = (input: ActivityDetails): ActivityDetails => cleanDetails(input, ROOT, REDACT);

test('命令、退出码和多文件补丁保持可读，移动路径相对工作区展示', () => {
  const diff = '@@ -1,2 +1,3 @@\n # 标题\n+<!-- heloo. -->\n+\n ## 背景';
  const details = clean({
    command: 'git diff --check -- /work/demo/README.md && head -5 README.md',
    exitCode: 0,
    outcome: 'succeeded',
    files: [
      { path: '/work/demo/README.md', kind: 'update', diff },
      { path: 'docs/notes.md', previousPath: '/work/demo/notes.md', kind: 'move' },
    ],
  });
  assert.deepEqual(details, {
    command: 'git diff --check -- ./README.md && head -5 README.md',
    exitCode: 0,
    outcome: 'succeeded',
    files: [
      { path: 'README.md', kind: 'update', diff },
      { path: 'docs/notes.md', previousPath: 'notes.md', kind: 'move' },
    ],
  });
  assert.deepEqual(clean(details), details);
});

test('屏蔽参数、授权头、URL 口令、项目令牌和补丁上下文的敏感值', () => {
  const inputs = [
    'curl -u fake:onlytest https://example.invalid',
    'curl --user=demo:onlytest -H "Authorization: Bearer onlytest" https://example.invalid',
    'curl -H "Cookie: session=onlytest; user=fake" https://example.invalid',
    'curl --password "onlytest part2" --token=onlytest --api-key onlytest',
    "curl --client-secret 'onlytest part2' --private-key onlytest",
    'git clone https://user:onlytest@example.invalid/path',
    'export SECRET_KEY=onlytest',
    'Authorization: Basic onlytest',
    'X-API-Key: onlytest',
    'Bearer onlytest',
    'Basic onlytest',
    'ghp_onlytestonlytest',
    'echo project-value',
  ];
  for (const command of inputs) {
    const diff = ['@@', ' ' + command, '-' + command, '+' + command].join('\n');
    const result = clean({ command, files: [{ path: 'examples.ts', kind: 'update', diff }] });
    assert.doesNotMatch(JSON.stringify(result), /onlytest|part2|project-value/);
    assert.ok(result.command);
    assert.ok(result.files?.[0].diff);
    assert.deepEqual(clean(result), result);
  }
});

test('敏感文件、越界路径、私钥块和敏感文件改名不展示 diff', () => {
  const diff = '+private-content';
  const privateKey =
    '-----BEGIN RSA PRIVATE KEY-----\nprivate-content\n-----END RSA PRIVATE KEY-----';
  const paths = [
    '.env',
    'app/.env.production',
    'config/.npmrc',
    'auth.json',
    'config/credentials.json',
    'id_ed25519',
    '.ssh/config',
    'cert/server.KEY',
    'demo.pem',
    '../another',
    'docs/../../another',
    '/work/demo-copy/',
    '../another/.env',
    'D:\\outside\\file',
    '~/.config/item',
    'file:///outside',
  ];
  const result = clean({
    command: 'echo ' + privateKey,
    files: [
      ...paths.map((path) => ({ path, kind: 'update' as const, diff })),
      { path: 'new.txt', previousPath: '.env', kind: 'move', diff },
      { path: 'ordinary.txt', kind: 'update', diff: privateKey },
      { path: 'masked.txt', kind: 'update', diff, hidden: true },
    ],
  });
  assert.equal(result.files?.length, paths.length + 3);
  assert.ok(result.files.every((file) => file.hidden && !file.diff));
  assert.doesNotMatch(
    JSON.stringify(result),
    /private-content|outside|another|demo-copy|PRIVATE KEY/,
  );
});

test('空字段和未知字段不会进入记录，配额在脱敏后累计计算', () => {
  assert.deepEqual(clean({}), {});
  const malformed: unknown = {
    command: { wrong: true },
    files: [null, {}, { path: 'file', kind: 'bad', diff: 3, secret: 'private' }],
    outcome: 'bad',
    exitCode: NaN,
    internal: 'private',
  };
  assert.deepEqual(clean(malformed as ActivityDetails), {
    files: [{ path: 'file', kind: 'unknown' }],
  });
  const result = clean({
    command: 'x'.repeat(9000),
    files: Array.from({ length: 46 }, (_, i) => ({
      path: 'docs/' + String(i).repeat(550),
      kind: 'add',
      diff: '+' + '文'.repeat(38000),
    })),
  });
  assert.ok(result.command && result.command.length <= 8000);
  assert.equal(result.files?.length, 40);
  assert.ok(result.files.every((file) => file.path.length <= 512 && file.truncated));
  assert.ok(result.files.every((file) => (file.diff?.length ?? 0) <= 32000));
  assert.ok(result.files.reduce((sum, file) => sum + (file.diff?.length ?? 0), 0) <= 48000);
  assert.ok(result.files[1].diff);
  assert.equal(result.files[2].diff, undefined);
});

test('跨行口令和直接写敏感文件不泄露值，普通鉴权业务代码仍可展示', () => {
  const result = clean({
    command: 'echo onlytest > /work/demo/.env.local',
    files: [
      { path: 'config.ts', kind: 'update', diff: '+const API_KEY =\n+  "onlytest";' },
      { path: 'src/auth.ts', kind: 'update', diff: '+const authenticated = true;' },
    ],
  });
  assert.doesNotMatch(JSON.stringify(result), /onlytest/);
  assert.equal(result.files?.[0].hidden, true);
  assert.equal(result.files?.[1].diff, '+const authenticated = true;');
});
