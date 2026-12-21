/**
 * 看板同源请求共用的 Axios 客户端，默认五秒超时。
 * @author Codex
 * @date 2026-12-21
 */
import axios from 'axios';

// 只调用看板所在站点，不依赖 Agent OS 的写入凭据。
export const client = axios.create({ timeout: 5000 });
