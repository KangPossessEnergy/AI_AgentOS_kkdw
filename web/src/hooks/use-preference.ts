/**
 * 以工作空间专用的键保存浏览器偏好。
 * @author Codex
 * @date 2026-12-21
 */
import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';

import { readJSON, writeJSON } from '@/utils/local-storage';

/**
 * 首次挂载读取偏好。无法写入时保留当前页面状态，刷新后以实际缓存为准。
 * @param name - 同一组件生命周期内固定的偏好名称。
 * @param fallback - 未保存或 JSON 解析失败时使用的初始值。
 * @returns 当前偏好和支持函数式更新的设置方法。
 */
export const usePreference = <T>(name: string, fallback: T): readonly [T, Dispatch<SetStateAction<T>>] => {
  const key = 'agent-os.dashboard.' + name;
  const [value, setValue] = useState<T>(() => readJSON(key, fallback)); // 只在首次渲染时读取浏览器缓存

  // 只同步当前偏好，不覆盖其他工作空间配置。
  useEffect(() => {
    writeJSON(key, value);
  }, [key, value]);

  return [value, setValue];
};
