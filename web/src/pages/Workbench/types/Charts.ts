import type { Day, RunFilter } from '@/types/Dashboard';

export interface ChartProps {
  days: Day[];
  showRuns: (filter: RunFilter) => void;
}
