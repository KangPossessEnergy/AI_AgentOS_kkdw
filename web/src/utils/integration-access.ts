/**
 * 联调状态仅接受后端约定的权限字段及不含值的缺项名称。
 * @author Codex
 * @date 2026-12-14
 */
import type { AccountSession } from '@/types/Account';

const CONFIG_NAME = /^(?:AGENT_OS|SMART_CLIP)_[A-Z0-9_]+(?: \/ (?:AGENT_OS|SMART_CLIP)_[A-Z0-9_]+)*$/;
const MIGRATION_NAME = /^(?:DataWind (?:JWT )?)?[\u4e00-\u9fa5]+（\d{2}(?:\/\d{2})*(?:，含触发器及其可见性)?）$/;

// 只读时返回限制原因，两个条件都满足时才提供会话标识。
export interface IntegrationAccess {
  contextId?: string;
  notice?: { label: '本地只读' | '账号只读'; reason: string };
}

// 缺项可能来自原始诊断信息，只展示符合名称格式的条目，不回显配置值。
const missingReason = (missing: unknown[]): string => {
  const names = missing.filter(name => typeof name === 'string' && (CONFIG_NAME.test(name) || MIGRATION_NAME.test(name)));
  return names.length ? `请补齐联调配置或表结构。缺少 ${names.join('、')}。` : '请检查启动终端中的联调缺项。';
};

// 只采信联调服务声明的模式，静态页面或其他服务的响应不能作为权限依据。
const isLocalIntegration = (data: unknown): data is Record<string, unknown> =>
  data !== null && typeof data === 'object' && 'mode' in data && data.mode === 'local-integration';

// 只有后端明确允许写入并且缺项列表为空，才不提示本地只读。
const localReadOnlyReason = (data: unknown): string | undefined => {
  if (!isLocalIntegration(data)) return '无法确认本地联调服务，请检查启动状态后刷新页面。';
  const missing = data.missingConfig;
  if (Array.isArray(missing) && missing.length) return missingReason(missing);
  if (data.readOnly !== false || !Array.isArray(missing)) {
    return '本地服务未开放写入，请检查启动终端中的联调配置。';
  }
};

/**
 * 同时说明服务和账号的限制，避免补齐配置后才发现还需要切换账号。
 * @param session - 调用方提供的账号会话。
 * @param data - 待检查的联调状态。
 * @returns 只读原因或会话标识。此工具不改变看板本地接口的权限。
 */
export const integrationAccess = (session: AccountSession, data: unknown): IntegrationAccess => {
  const localReason = localReadOnlyReason(data);
  const accountReason = session.canCreate === true ? '' : '当前会话未获得写入权限。请核对账号授权后刷新页面。';
  if (localReason) return { notice: { label: '本地只读', reason: localReason + accountReason } };
  if (accountReason) return { notice: { label: '账号只读', reason: accountReason } };
  return { contextId: session.contextId };
};
