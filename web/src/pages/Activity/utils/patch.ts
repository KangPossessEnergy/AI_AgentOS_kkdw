/**
 * 将单次工具返回的补丁按增删行拆分，保留上下文和原始缩进。
 * @author Codex
 * @date 2026-12-21
 */
import type { ActivityFile } from '@/types/Activity';

// 只有补丁明确给出起始行号时才显示行号，不能根据本地文件内容猜测。
interface PatchLine {
  text: string;
  kind: 'add' | 'remove' | 'context' | 'header';
  before?: number;
  after?: number;
}

// 统计本次补丁里实际可见的行，截断的补丁不表示整个文件的变化量。
interface VisiblePatch {
  lines: PatchLine[];
  added: number;
  removed: number;
}

// 在带行号和不带行号的两个区块之间切换时清空旧行号。
interface Position {
  before?: number;
  after?: number;
}

// 文件头中的 --- 和 +++ 不计入增删，进入区块后保留代码本身的连续加减号。
const classify = (text: string, inHunk: boolean): PatchLine['kind'] => {
  if (text.startsWith('@@') || text.startsWith('\\ ')) return 'header';
  if (!inHunk && /^(diff --git |index |--- |\+\+\+ )/.test(text)) return 'header';
  if (text.startsWith('+')) return 'add';
  if (text.startsWith('-')) return 'remove';
  return 'context';
};

// 删除行只占原文件行号，新增行只占新文件行号，上下文行同时占用两侧。
const numberLine = (line: PatchLine, position: Position): void => {
  if (line.kind === 'header') return;
  if (line.kind !== 'add' && position.before !== undefined) line.before = position.before++;
  if (line.kind !== 'remove' && position.after !== undefined) line.after = position.after++;
};

/**
 * 解析本次操作的统一差异或不含行号的 apply_patch 片段。
 * @param file - 看板接口已筛选的单个文件，不读取本地工作区。
 * @returns 可见区块与增删数。隐藏或未提供的补丁不生成统计。
 */
export const readPatch = (file: ActivityFile): VisiblePatch | undefined => {
  if (file.hidden || !file.diff) return undefined;
  const lines: PatchLine[] = [];
  let position: Position = {};
  let inHunk = false;
  let added = 0;
  let removed = 0;

  for (const text of file.diff.replace(/\r?\n$/, '').split(/\r?\n/)) {
    if (text.startsWith('@@')) {
      inHunk = true;
      const range = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(text);
      position = range ? { before: Number(range[1]), after: Number(range[2]) } : {};
    }
    const line: PatchLine = { text, kind: classify(text, inHunk) };
    if (line.kind === 'add') added += 1;
    if (line.kind === 'remove') removed += 1;
    numberLine(line, position);
    lines.push(line);
  }
  return { lines, added, removed };
};
