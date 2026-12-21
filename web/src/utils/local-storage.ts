/**
 * 账号缓存和看板偏好共用的本地存储工具。
 * @author Codex
 * @date 2026-12-21
 */

/**
 * 从浏览器缓存恢复 JSON，不检查业务字段。
 * @param key - 调用方分配的缓存键。
 * @param fallback - 缺失、内容为空值、解析失败或存储不可用时的默认值。
 * @returns 已解析的内容或默认值。
 */
export const readJSON = <T>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback;
  } catch {
    return fallback;
  }
};

/**
 * 把可序列化的值保存到当前站点的浏览器存储。
 * @param key - 要更新的缓存键。
 * @param value - 当前偏好或账号信息。
 * @returns 序列化或写入失败时返回 false，调用方仍可保留本次会话的值。
 */
export const writeJSON = <T>(key: string, value: T): boolean => {
  try {
    const text = JSON.stringify(value);
    if (text === undefined) return false;
    localStorage.setItem(key, text);
    return true;
  } catch {
    return false;
  }
};

/** 读取账号缓存中的令牌，未设置时返回空字符串。 */
export const getToken = (): string => localStorage.getItem('token') || '';

/** 保存调用方传入的令牌，看板读取本地数据不调用此方法。 */
export const setToken = (token: string): void => localStorage.setItem('token', token);

/** 只移除令牌，保留用户信息和角色。 */
export const clearToken = (): void => localStorage.removeItem('token');

/** 恢复已缓存的用户信息，缓存不存在或损坏时返回空对象。 */
export const getUserInfo = (): Record<string, unknown> => readJSON('userInfo', {});

/** 将用户信息单独缓存，不影响当前角色。 */
export const setUserInfo = (userInfo: object): void => {
  writeJSON('userInfo', userInfo);
};

/** 移除用户信息，不删除其他账号字段。 */
export const clearUserInfo = (): void => localStorage.removeItem('userInfo');

/** 读取当前角色，未选择角色时返回 null。 */
export const getUserRole = (): string | null => localStorage.getItem('role');

/** 保存当前选择的角色标识。 */
export const setUserRole = (role: string): void => localStorage.setItem('role', role);

/** 只清除角色，切换角色时仍可读取用户信息。 */
export const clearUserRole = (): void => localStorage.removeItem('role');

/** 仅清理当前账号相关的三个键，保留看板偏好、收藏和演示任务。 */
export const clearAll = (): void => {
  clearToken();
  clearUserInfo();
  clearUserRole();
};
