import axios from 'axios';

// 只调用看板所在站点，不依赖 Agent OS 的写入凭据。
export const client = axios.create({ timeout: 5000 });
