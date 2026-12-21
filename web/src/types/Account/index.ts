/**
 * 联调权限工具读取的账号信息和会话检查结果。
 * @author Codex
 * @date 2026-12-21
 */

// 由调用方提供的会话摘要。当前看板的本地文件接口始终只读。
export interface AccountSession {
  displayName: string;
  companyName?: string;
  contextId: string; // 区分不同账号或工作空间的会话
  canCreate: boolean; // 账号侧是否授予创建权限，仍需结合服务状态
  reviewReminders?: boolean;
}

/** authenticated 携带会话，其他状态分别表示需登录、无权限或服务暂不可用。 */
export type AccountCheckResult =
  | { status: 'authenticated'; session: AccountSession }
  | { status: 'login-required' | 'forbidden' | 'unavailable' };
