/**
 * 跨时区展示使用的北京时间格式和固定时长换算。
 * @author Codex
 * @date 2026-12-21
 */
export const DAY_MS = 86_400_000;
export const BEIJING_DATE_FORMAT = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai", dateStyle: "short" });
