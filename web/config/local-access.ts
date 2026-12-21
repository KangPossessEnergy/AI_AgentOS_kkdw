import type { IApi } from 'umi';

import { localAccess } from '../server/local';

// 在 Umi 提供页面、静态资源或代理请求前检查本机访问权限。
const localAccessPlugin = (api: IApi): void => {
  api.addBeforeMiddlewares(() => [localAccess]);
};

export default localAccessPlugin;
