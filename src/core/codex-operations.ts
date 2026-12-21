/**
 * 从 Codex 工具调用中还原命令和文件补丁。只解析字面量，不执行会话中的脚本。
 * @author Codex
 * @date 2026-12-21
 */
import { parse, type CallExpression, type Expression, type SpreadElement } from 'acorn';

import type { ActivityFile } from '../../shared/activity.js';

// 一次 apply_patch 可以涉及多个文件，保留同一调用的边界，供上层与执行回执匹配。
export type RecordedOperation = { command: string } | { files: ActivityFile[] };

const FILE_HEADER = /^\*\*\* (Add|Update|Delete) File: (.+)$/;
const MOVE_HEADER = '*** Move to: ';

// 文件头之后允许有一个移动目标；上下文中的同名内容会带空格或增删标记。
const decodeFile = (op: string, path: string, lines: string[]): ActivityFile | undefined => {
  const file: ActivityFile = {
    path,
    kind: op === 'Add' ? 'add' : op === 'Delete' ? 'delete' : 'update',
  };
  if (file.kind === 'update' && lines[0]?.startsWith(MOVE_HEADER)) {
    file.previousPath = path;
    file.path = lines[0].slice(MOVE_HEADER.length).trim();
    lines.shift();
    if (!file.path) return;
    file.kind = 'move';
  }
  if (lines.at(-1) === '*** End of File') lines.pop();
  if (file.kind === 'delete' && lines.length) return;
  if (file.kind === 'add' && lines.some((line) => !line.startsWith('+'))) return;
  if (file.kind === 'update' && !lines.some((line) => /^[+-]/.test(line))) return;
  if (lines.some((line) => line && !/^(?:[ +-]|@@)/.test(line))) return;
  if (lines.length) file.diff = lines.join('\n');
  return file;
};

/**
 * 拆分 apply_patch 文件段，保留原始上下文及增删行，删除文件时不虚构原文。
 * @param patch - 一份完整补丁，允许多个文件和多个修改区块。
 * @returns 按补丁顺序排列的文件；不完整或无法识别时返回空数组。
 */
export const parsePatch = (patch: string): ActivityFile[] => {
  const lines = patch.trim().split(/\r?\n/);
  if (lines.shift() !== '*** Begin Patch' || lines.pop() !== '*** End Patch') return [];
  const files: ActivityFile[] = [];
  let index = 0;
  while (index < lines.length) {
    const header = FILE_HEADER.exec(lines[index++]);
    if (!header || !header[2].trim()) return [];
    const start = index;
    while (index < lines.length && !FILE_HEADER.test(lines[index])) index++;
    const file = decodeFile(header[1], header[2].trim(), lines.slice(start, index));
    if (!file) return [];
    files.push(file);
  }
  return files;
};

// 模板字符串只有不含插值时才能确定最终内容。
const literal = (node: Expression | SpreadElement): string | undefined => {
  if (node.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node.type === 'TemplateLiteral' && !node.expressions.length)
    return node.quasis[0].value.cooked ?? undefined;
};

// 动态键和展开属性可能重写前面的 cmd，遇到这些情况不采信整个调用。
const commandLiteral = (node: Expression | SpreadElement): string | undefined => {
  if (node.type !== 'ObjectExpression') return;
  let command: string | undefined;
  for (const property of node.properties) {
    if (property.type !== 'Property' || property.computed || property.kind !== 'init') return;
    const key = property.key.type === 'Identifier' ? property.key.name : literal(property.key);
    if (key !== 'cmd') continue;
    if (command !== undefined) return;
    command = literal(property.value);
    if (command === undefined) return;
  }
  return command;
};

// 明确限定 exec 包装器内可识别的工具类型，任何其他参数都不转发到看板。
const operation = (name: string, value: unknown): RecordedOperation[] => {
  if (typeof value !== 'string' || !value.trim()) return [];
  if (name === 'exec_command') return [{ command: value }];
  if (name !== 'apply_patch') return [];
  const files = parsePatch(value);
  return files.length ? [{ files }] : [];
};

// 只认 tools.方法名；同名的普通函数、计算属性和可选调用均不视作已执行。
const unwrapCall = (node: CallExpression): RecordedOperation[] => {
  const { callee, arguments: args } = node;
  if (callee.type === 'Identifier' && callee.name === 'text') return args.flatMap(unwrap);
  if (
    callee.type !== 'MemberExpression' ||
    callee.computed ||
    callee.optional ||
    callee.object.type !== 'Identifier' ||
    callee.property.type !== 'Identifier'
  )
    return [];
  const name = callee.property.name;
  const owner = callee.object.name;
  if (['JSON.stringify', 'Promise.all'].includes(`${owner}.${name}`)) return args.flatMap(unwrap);
  if (owner !== 'tools' || args.length !== 1) return [];
  return operation(name, name === 'exec_command' ? commandLiteral(args[0]) : literal(args[0]));
};

// 只沿无条件求值的表达式拆开输出包装，跳过回调、条件分支、循环和动态调用。
const unwrap = (node: Expression | SpreadElement | null): RecordedOperation[] => {
  if (!node) return [];
  if (node.type === 'AwaitExpression') return unwrap(node.argument);
  if (node.type === 'ArrayExpression') return node.elements.flatMap(unwrap);
  if (node.type === 'MemberExpression' && !node.optional && node.object.type !== 'Super')
    return unwrap(node.object);
  if (node.type === 'CallExpression' && !node.optional) return unwrapCall(node);
  return [];
};

// 只处理顶层的顺序调用。重定义 tools 或改变控制流后无法确认后续操作的归属。
const scriptOperations = (input: string): RecordedOperation[] => {
  const script = parse(input, { ecmaVersion: 'latest', sourceType: 'module' });
  const entries: RecordedOperation[] = [];
  for (const statement of script.body) {
    if (statement.type === 'EmptyStatement') continue;
    if (statement.type === 'VariableDeclaration') {
      for (const declaration of statement.declarations) {
        if (declaration.id.type !== 'Identifier' || declaration.id.name === 'tools') return [];
        if (declaration.init) entries.push(...unwrap(declaration.init));
      }
    } else if (statement.type === 'ExpressionStatement') {
      if (statement.expression.type === 'AssignmentExpression') break;
      entries.push(...unwrap(statement.expression));
    } else break;
  }
  return entries;
};

/**
 * 从单条 response_item 的 payload 中提取操作。是否成功由调用方核对工具回执。
 * @param payload - 已核对会话归属的工具调用。
 * @returns 可确认的命令或文件补丁，不包含包装脚本和命令输出。
 */
export const extractOperations = (payload: Record<string, unknown>): RecordedOperation[] => {
  const { type, name, input } = payload;
  const args = payload.arguments;
  try {
    if (type === 'custom_tool_call' && typeof input === 'string') {
      if (name === 'exec') return scriptOperations(input);
      if (name === 'apply_patch') return operation(name, input);
    }
    if (type === 'function_call' && name === 'exec_command' && typeof args === 'string') {
      return operation(name, JSON.parse(args)?.cmd);
    }
  } catch {
    // 单条记录可能损坏或只写了一部分，不能让它影响其他轮次。
    return [];
  }
  return [];
};
