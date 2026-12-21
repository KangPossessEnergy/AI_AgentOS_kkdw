/**
 * 飞书记录列表的受控筛选条件与选中状态。
 * @author Codex
 * @date 2026-12-21
 */
import type { ActivityRun } from '@/types/Activity';

// 列表只处理展示，选中的运行同时决定右侧详情。
export interface RunFeedProps {
  rows: ActivityRun[];
  selected?: ActivityRun;
  query: string;
  status: string;
  pinned: boolean; // 手动选中记录时暂停跟随
  newer: number; // 位于选中记录之前的匹配消息数
  search: (keyword: string) => void;
  filter: (status: string) => void;
  select: (id: string) => void;
  follow: () => void; // 清除固定记录，恢复跟随
}

// 列表项接收单条消息，点击时仅回传其标识。
export interface EntryProps {
  run: ActivityRun;
  active: boolean;
  select: RunFeedProps['select'];
}

// 筛选栏只读当前搜索条件与更新接口。
export type FilterProps = Pick<RunFeedProps, 'query' | 'search' | 'status' | 'filter'>;
