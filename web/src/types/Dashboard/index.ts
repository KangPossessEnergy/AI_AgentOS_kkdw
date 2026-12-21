export interface Agent {
  id: string;
  name: string;
  engine: string;
}

export interface Schedule {
  id: string;
  name: string;
  agentId: string;
  rule: string;
  status: 'active' | 'paused' | 'completed';
  nextRunAt?: string;
}

export interface Run {
  id: string;
  scheduleId: string;
  startedAt: string;
  completedAt?: string;
  status: 'running' | 'succeeded' | 'failed' | 'skipped';
}

export interface DashboardData {
  agents: Agent[];
  schedules: Schedule[];
  runs: Run[];
}

export interface RunRow extends Run {
  schedule?: Schedule;
  agent?: Agent;
}

export interface RunFilter {
  agentId?: string;
  scheduleId?: string;
  status?: Run['status'] | 'finished';
  from?: string;
  until?: string;
}

export interface Summary {
  total: number;
  success: number | null;
  average: number | null;
  failures: number;
}

export interface Day extends Summary {
  date: string;
  runs: RunRow[];
}
