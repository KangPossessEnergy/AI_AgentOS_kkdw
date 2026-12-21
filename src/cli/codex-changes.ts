/** Codex JSON 流中只收集命令本身和文件改动，不转发命令输出。 */
import type { ActivityFile } from '../../shared/activity.js';

type RecordValue = Record<string, unknown>;

// 不同 CLI 版本的变更类型可能是字符串，或带有 move_path 的对象。
function changeKind(value: unknown): ActivityFile['kind'] {
  switch (value) {
    case 'add':
    case 'create':
      return 'add';
    case 'update':
    case 'modify':
      return 'update';
    case 'delete':
    case 'remove':
      return 'delete';
    case 'move':
    case 'rename':
      return 'move';
    default:
      return 'unknown';
  }
}

function change(value: unknown, key?: string): ActivityFile[] {
  if (!value || typeof value !== 'object') return [];
  const entry = value as RecordValue;
  const path = key ?? entry.path;
  if (typeof path !== 'string' || !path) return [];
  const kind = typeof entry.kind === 'object' && entry.kind ? (entry.kind as RecordValue) : entry;
  const move = kind.move_path ?? kind.movePath ?? entry.move_path;
  const previous = entry.previous_path ?? entry.old_path;
  const file: ActivityFile = { path, kind: changeKind(kind.type ?? entry.kind) };
  if (typeof move === 'string' && move !== path) {
    file.kind = 'move';
    file.previousPath = path;
    file.path = move;
  } else if (typeof previous === 'string') {
    file.previousPath = previous;
    file.kind = 'move';
  }
  const patch = entry.unified_diff ?? entry.unifiedDiff ?? entry.diff ?? kind.unified_diff;
  if (typeof patch === 'string' && patch) file.diff = patch;
  return [file];
}

/** 兼容按路径映射和按文件排列的多文件事件。 */
export function codexFiles(item: RecordValue): ActivityFile[] {
  const changes = item.changes;
  if (Array.isArray(changes)) return changes.flatMap((entry) => change(entry));
  if (changes && typeof changes === 'object') {
    return Object.entries(changes).flatMap(([key, value]) => change(value, key));
  }
  return change(item);
}
