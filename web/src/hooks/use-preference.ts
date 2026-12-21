import { useEffect, useState } from 'react';

export const usePreference = <T,>(name: string, fallback: T) => {
  const key = 'agent-os.dashboard.' + name;
  const [value, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback;
    } catch {
      return fallback;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // 隐私模式或空间不足时保留本次会话中的修改。
    }
  }, [key, value]);

  return [value, set] as const;
};
