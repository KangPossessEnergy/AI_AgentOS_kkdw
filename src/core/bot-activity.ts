/**
 * 单任务开发者的运行记录。保存脱敏后的消息、工具操作、补丁和回复，不记录系统提示词及工具输出。
 */
import { randomUUID } from 'node:crypto';
import { dirname } from 'node:path';
import { mkdir, readFile, rename, utimes, writeFile } from 'node:fs/promises';

import { cleanDetails, type ActivityDetails } from './activity-details.js';
import { mergeTurnDetails, recordedTurns } from './turn-details.js';
import type { CliEvent, CliRunStats } from '../cli/types.js';
import type { TaskProgressSnapshot } from './task-progress.js';
import type { ActivityRun, ActivitySnapshot, ActivityStep } from '../../shared/activity.js';

export type { ActivityRun, ActivitySnapshot, ActivityStep };

const MAX_RUNS = 100;
const MAX_STEPS = 120;
const now = (): string => new Date().toISOString();

// 除项目中已知的凭据外，过滤出现在消息和模型输出中的常见令牌、个人目录和飞书标识。
export function createRedactor(secrets: string[]) {
  const values = [...new Set(secrets.filter((value) => value.length >= 6))].sort(
    (a, b) => b.length - a.length,
  );
  return (input: string, limit = 32_000): string => {
    let text = input;
    for (const secret of values) text = text.replaceAll(secret, '[已隐藏]');
    text = text
      .replace(/\b(?:ou|oc|om|omt|on|cli|img_v\d+|file_v\d+)_[a-zA-Z0-9_-]{8,}\b/g, '[标识已隐藏]')
      .replace(/\b(?:Bearer\s+[\w.=/-]+|sk-[\w-]{10,})/gi, '[凭据已隐藏]')
      .replace(
        /(["']?[\w.-]{0,64}(?:password|secret|token|api[_-]?key)["']?\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s,;]+)/gi,
        '$1[已隐藏]',
      )
      .replace(/\/(Users|home)\/[^\s/]+\//g, '~/');
    return text.length > limit ? text.slice(0, limit - 8) + '…[已截断]' : text;
  };
}

type Redact = ReturnType<typeof createRedactor>;

// 只接收显式列出的展示字段，历史和实时数据走同样的脱敏规则。
function cleanRun(run: ActivityRun, redact: Redact, workspaceDir: string): ActivityRun {
  const { id, receivedAt, finishedAt, status, delivery, source } = run;
  return {
    id,
    receivedAt,
    finishedAt,
    status,
    delivery,
    source,
    toolCount: run.toolCount,
    cardDurationMs: run.cardDurationMs,
    totalTokens: run.totalTokens,
    message: redact(run.message),
    reply: run.reply === undefined ? undefined : redact(run.reply),
    steps: run.steps.slice(-MAX_STEPS).map(({ at, kind, text, ...details }) => ({
      at,
      kind,
      text: redact(text, 600),
      ...(kind === 'tool_start' || kind === 'tool_end'
        ? cleanDetails(details, workspaceDir, redact)
        : {}),
    })),
  };
}

/** 一条消息的步骤只能追加到自己的记录，并发话题不共用进度或回复。 */
export class ActivityTrace {
  private tools = new Map<string, ActivityStep>();

  constructor(
    private readonly run: ActivityRun,
    private readonly redact: Redact,
    private readonly changed: () => void,
    private readonly workspaceDir: string,
  ) {}

  step(kind: ActivityStep['kind'], text: string, details: ActivityDetails = {}): ActivityStep {
    const steps = this.run.steps;
    if (steps.length >= MAX_STEPS) steps.splice(1, 1);
    const step = { at: now(), kind, text: this.redact(text, 600), ...details };
    steps.push(step);
    this.changed();
    return step;
  }

  started(engine = 'Codex'): void {
    this.run.status = 'running';
    this.run.toolCount = 0;
    this.step('started', '已发送任务卡片，正在启动 ' + engine);
  }

  // item.completed 有时才带变更清单和退出码，按工具 ID 更新，不让命令重复出现。
  private endTool(event: Extract<CliEvent, { type: 'tool_end' }>): void {
    const start = this.tools.get(event.toolUseId);
    this.tools.delete(event.toolUseId);
    const label = start?.text ?? event.label ?? '工具调用';
    const details = cleanDetails(
      { ...event, outcome: event.failed ? 'failed' : 'succeeded' },
      this.workspaceDir,
      this.redact,
    );
    if (start && this.run.steps.includes(start)) {
      // 完成事件可能只含路径，不应丢掉开始时已经收到的补丁。
      if (start.files && details.files) {
        const files = details.files;
        for (const file of start.files) {
          const after = files.find((item) => item.path === file.path);
          if (after && !after.diff && !after.hidden && file.diff) Object.assign(after, file);
        }
      }
      Object.assign(start, details);
      this.step('tool_end', label + (event.failed ? '失败' : '完成'));
    } else {
      this.step('tool_end', label + (event.failed ? '失败' : '完成'), details);
    }
  }

  // 只补当前会话本轮缺少的文件补丁。日志读取失败不延迟或阻断飞书回复。
  async completePatches(sessionId: string, promptPrefix: string, question: string): Promise<void> {
    if (!this.run.steps.some((step) => step.files?.some((file) => !file.hidden && !file.diff)))
      return;
    const records = await recordedTurns(
      { sessionId, promptPrefix, workspaceDir: this.workspaceDir },
      this.run.receivedAt,
    );
    const turns = records.map((record) => cleanRun(record, this.redact, this.workspaceDir));
    if (mergeTurnDetails(this.run, turns, this.redact(question))) this.changed();
  }

  // 实时事件只投影到允许展示的字段，工具原始输出和会话标识不会落盘。
  onEvent = (event: CliEvent): void => {
    if (this.run.finishedAt) return;
    if (event.type === 'session') this.step('notice', 'Codex 已接入话题会话');
    if (event.type === 'turn_started') this.step('progress', 'Codex 开始处理本轮任务');
    if (event.type === 'tool_start') {
      this.run.toolCount = (this.run.toolCount ?? 0) + 1;
      const details = cleanDetails(
        { ...event, outcome: 'running' },
        this.workspaceDir,
        this.redact,
      );
      this.tools.set(event.toolUseId, this.step('tool_start', event.label, details));
    }
    if (event.type === 'tool_end') this.endTool(event);
    if (event.type === 'result' && event.answer && event.phase !== 'final_answer') {
      this.step('progress', event.answer);
    }
  };

  // 终卡与看板共用同一时刻的统计，不把飞书回传等待计入卡片耗时。
  cardStats(progress: TaskProgressSnapshot, stats?: CliRunStats): void {
    if (this.run.finishedAt) return;
    this.run.toolCount = progress.toolCount;
    this.run.cardDurationMs = stats?.durationMs ?? progress.elapsedMs;
    this.run.totalTokens = stats?.totalTokens;
  }

  generated(reply: string): void {
    if (this.run.finishedAt) return;
    this.run.status = 'replying';
    this.run.reply = this.redact(reply);
    // 某些 CLI 版本不提供 phase，最后一条公开消息与最终答案相同，只展示一次。
    const last = this.run.steps.at(-1);
    if (last?.kind === 'progress' && last.text === this.redact(reply, 600)) this.run.steps.pop();
    this.step('generated', 'Codex 已生成回复，正在回传飞书');
  }

  finish(
    status: 'succeeded' | 'failed' | 'handled' | 'waiting' | 'cancelled',
    delivery: ActivityRun['delivery'],
    text: string,
    reply?: string,
  ): void {
    if (this.run.finishedAt) return;
    for (const tool of this.tools.values()) tool.outcome = 'unknown';
    this.tools.clear();
    if (reply !== undefined) this.run.reply = this.redact(reply);
    this.run.finishedAt = now();
    this.run.delivery = delivery;
    this.run.status = status;
    this.step(status === 'failed' || delivery === 'failed' ? 'error' : 'delivered', text);
  }
}

/** 快照按接收时间倒序，原子替换；写入失败不会中断机器人回复。 */
export class BotActivity {
  private snapshot: ActivitySnapshot = {
    version: 1,
    connection: 'offline',
    updatedAt: now(),
    runs: [],
  };
  private pending?: Promise<void>;
  private dirty = false;
  private readonly redact: Redact;

  private constructor(
    private readonly file: string,
    secrets: string[],
    private readonly workspaceDir: string,
  ) {
    this.redact = createRedactor(secrets);
  }

  static async open(
    file: string,
    secrets: string[] = [],
    workspaceDir = process.cwd(),
  ): Promise<BotActivity> {
    const store = new BotActivity(file, secrets, workspaceDir);
    await mkdir(dirname(file), { recursive: true, mode: 0o700 });
    try {
      const saved: ActivitySnapshot = JSON.parse(await readFile(file, 'utf8'));
      if (saved.version !== 1 || !Array.isArray(saved.runs))
        throw new Error('无法读取运行记录版本');
      store.snapshot.runs = saved.runs
        .slice(0, MAX_RUNS)
        .map((run) => cleanRun(run, store.redact, workspaceDir));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    return store;
  }

  // 为升级前的历史行补齐明细，不新建记录，也不更改消息、回执和原有链接。
  async restoreDetails(records: ActivityRun[]): Promise<number> {
    const turns = records.map((record) => cleanRun(record, this.redact, this.workspaceDir));
    let updated = 0;
    for (const run of this.snapshot.runs) {
      if (!run.finishedAt || !mergeTurnDetails(run, turns)) continue;
      if (run.steps.length > MAX_STEPS) run.steps.splice(1, run.steps.length - MAX_STEPS);
      updated++;
    }
    if (updated) {
      this.changed();
      await this.flush();
    }
    return updated;
  }

  // 仅由显式的历史导入操作调用。展示 ID 与原始会话和轮次标识无关。
  async importHistory(records: ActivityRun[]): Promise<void> {
    const times = new Set(this.snapshot.runs.map((run) => run.receivedAt));
    for (const record of records) {
      if (times.has(record.receivedAt)) continue;
      this.snapshot.runs.push(
        cleanRun({ ...record, id: randomUUID() }, this.redact, this.workspaceDir),
      );
      times.add(record.receivedAt);
    }
    this.snapshot.runs.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
    this.snapshot.runs.splice(MAX_RUNS);
    this.changed();
    await this.flush();
  }

  /** 启动时结束上个进程留下的未完成任务，心跳仅更新文件时间，不创建任何业务计划。 */
  start(): () => void {
    for (const run of this.snapshot.runs) {
      if (run.finishedAt) continue;
      run.status = 'interrupted';
      for (const step of run.steps) if (step.outcome === 'running') step.outcome = 'unknown';
      run.finishedAt = now();
      run.delivery = 'unknown';
      new ActivityTrace(run, this.redact, this.changed, this.workspaceDir).step(
        'error',
        '监听进程重启，任务结果未确认',
      );
    }
    this.connection('connecting');
    const heartbeat = setInterval(() => {
      if (this.dirty) {
        this.changed();
        return;
      }
      const time = new Date();
      void utimes(this.file, time, time).catch(() => this.changed());
    }, 15_000);
    heartbeat.unref();
    return () => clearInterval(heartbeat);
  }

  connection = (state: ActivitySnapshot['connection']): void => {
    this.snapshot.connection = state;
    this.changed();
  };

  receive(message: string, workspaceDir = this.workspaceDir): ActivityTrace {
    const record: ActivityRun = {
      id: randomUUID(),
      receivedAt: now(),
      message: this.redact(message),
      status: 'received',
      delivery: 'pending',
      source: 'live',
      steps: [],
    };
    this.snapshot.runs.unshift(record);
    this.snapshot.runs.splice(MAX_RUNS);
    const trace = new ActivityTrace(record, this.redact, this.changed, workspaceDir);
    trace.step('received', '收到飞书消息');
    return trace;
  }

  private changed = (): void => {
    this.dirty = true;
    this.snapshot.updatedAt = new Date(
      Math.max(Date.now(), Date.parse(this.snapshot.updatedAt) + 1),
    ).toISOString();
    if (!this.pending) this.pending = this.write();
  };

  private async write(): Promise<void> {
    try {
      while (this.dirty) {
        this.dirty = false;
        const temp = this.file + '.tmp';
        await writeFile(temp, JSON.stringify(this.snapshot), { mode: 0o600 });
        await rename(temp, this.file);
      }
    } catch {
      this.dirty = true;
      console.warn('[看板] 本次运行记录写入失败，稍后重试');
    } finally {
      this.pending = undefined;
    }
  }

  async flush(): Promise<void> {
    await this.pending;
    if (this.dirty) throw new Error('运行记录尚未保存');
  }
}
