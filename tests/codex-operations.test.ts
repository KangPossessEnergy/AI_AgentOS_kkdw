/**
 * 仅使用离线字符串检查补丁和命令解析，不执行任何工具调用。
 * @author Codex
 * @date 2026-12-21
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  extractOperations,
  parsePatch,
  type RecordedOperation,
} from '../src/core/codex-operations.js';

const HUNK = '@@\n # 示例\n \n+<!-- hello -->\n+\n ## 背景';
const PATCH = `*** Begin Patch\n*** Update File: README.md\n${HUNK}\n*** End Patch`;

// 模拟 Codex 在同一条 exec 记录里组合多个工具调用。
const script = (input: string): RecordedOperation[] =>
  extractOperations({ type: 'custom_tool_call', name: 'exec', input });

test('从嵌套包装中按顺序提取命令和补丁，保留引号、转义和多行内容', () => {
  const input = [
    "text((await tools.exec_command({cmd:'head -5 README.md; git status --short -- README.md'})).output)",
    'await tools.apply_patch(' + JSON.stringify(PATCH) + ')',
    'text((await tools.exec_command({cmd:"git diff --check -- README.md && head -5 README.md"})).output)',
  ].join(';');
  assert.deepEqual(script(input), [
    { command: 'head -5 README.md; git status --short -- README.md' },
    { files: [{ path: 'README.md', kind: 'update', diff: HUNK }] },
    { command: 'git diff --check -- README.md && head -5 README.md' },
  ]);
  const command = 'printf "A\\B"\ncat "file name"';
  assert.deepEqual(
    script(
      'const r=await tools.exec_command({"cmd":' + JSON.stringify(command) + '});text(r.output)',
    ),
    [{ command }],
  );
});

test('识别直接工具调用及 Promise.all 中不带插值的静态命令', () => {
  assert.deepEqual(
    extractOperations({ type: 'custom_tool_call', name: 'apply_patch', input: PATCH }),
    [{ files: [{ path: 'README.md', kind: 'update', diff: HUNK }] }],
  );
  assert.deepEqual(
    extractOperations({
      type: 'function_call',
      name: 'exec_command',
      arguments: '{"cmd":"git status","env":"private"}',
    }),
    [{ command: 'git status' }],
  );
  assert.deepEqual(
    script(
      'text(JSON.stringify(await Promise.all([tools.exec_command({cmd:`pwd`}),tools.exec_command({cmd:"ls"})])))',
    ),
    [{ command: 'pwd' }, { command: 'ls' }],
  );
});

test('同一补丁保留新增、删除、移动文件及多个修改块，空删除不产生伪造 diff', () => {
  const input = [
    '*** Begin Patch',
    '*** Add File: docs/new file.md',
    '+新增',
    '+',
    '*** Delete File: obsolete.txt',
    '*** Update File: old.ts',
    '*** Move to: nested/new.ts',
    '@@ function f',
    '-old',
    '+new',
    '@@',
    '-next',
    '+end',
    '*** End of File',
    '*** End Patch',
  ].join('\r\n');
  assert.deepEqual(parsePatch(input), [
    { kind: 'add', path: 'docs/new file.md', diff: '+新增\n+' },
    { kind: 'delete', path: 'obsolete.txt' },
    {
      kind: 'move',
      path: 'nested/new.ts',
      previousPath: 'old.ts',
      diff: '@@ function f\n-old\n+new\n@@\n-next\n+end',
    },
  ]);
});

test('忽略嵌在字符串、注释、分支、动态键和延迟回调里的样本', () => {
  for (const input of [
    'text(\'tools.exec_command({cmd:"ignored"})\')',
    '// tools.exec_command({cmd:"ignored"})',
    'if(flag) await tools.exec_command({cmd:"ignored"})',
    'const f=()=>tools.exec_command({cmd:"ignored"})',
    'flag && tools.exec_command({cmd:"ignored"})',
    'tools.exec_command({cmd:`echo ${value}`})',
    'tools.exec_command({cmd:"ignored",...params})',
    'tools.exec_command({cmd:"ignored",[key]:"unknown"})',
    'tools.exec_command({cmd:"ignored",cmd:dynamic})',
    'tools.exec_command({cmd:dynamic,cmd:"ignored"})',
    'tools.exec_command({cmd:"ignored",cmd:"other"})',
    'tools = other,tools.exec_command({cmd:"ignored"})',
    'tools?.exec_command({cmd:"ignored"})',
    'tools["exec_command"]({cmd:"ignored"})',
    'const tools = {}; tools.exec_command({cmd:"ignored"})',
    'other.exec_command({cmd:"ignored"})',
    'tools.exec_command({cmd:"broken',
    'throw new Error(); tools.exec_command({cmd:"ignored"})',
    'tools.apply_patch("invalid")',
  ])
    assert.deepEqual(script(input), []);
  assert.deepEqual(
    extractOperations({ type: 'function_call', name: 'exec_command', arguments: '{broken' }),
    [],
  );
  assert.deepEqual(
    extractOperations({
      type: 'custom_tool_call_output',
      name: 'exec',
      input: 'tools.exec_command({cmd:"ignored"})',
    }),
    [],
  );
  assert.deepEqual(parsePatch(PATCH.replace('*** End Patch', '')), []);
  assert.deepEqual(parsePatch(PATCH.replace('README.md', '')), []);
});
