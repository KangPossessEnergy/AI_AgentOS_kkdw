/**
 * 让 Umi 开发服务与构建预览复用相同的本机访问检查。
 * @author Codex
 * @date 2026-12-21
 */
import type { IApi } from 'umi';

import { localAccess } from '../server/local';

/**
 * 在页面与静态资源处理前检查连接来源，本地数据请求直接由中间件响应。
 *
 * @param api - Umi 注册开发服务中间件的插件接口。
 */
const localAccessPlugin = (api: IApi): void => {
  api.addBeforeMiddlewares(() => [localAccess]);
};

export default localAccessPlugin;
