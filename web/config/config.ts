/**
 * 配置 Umi 路由、编译选项和本机访问检查。
 * @author Codex
 * @date 2026-12-21
 */
import { defineConfig } from 'umi';
import { resolve } from 'node:path';

import { routes } from './routes';

export default defineConfig({
  title: 'Agent OS',
  metas: [
    { name: 'viewport', content: 'width=device-width, initial-scale=1' },
    { name: 'theme-color', content: '#fffaf4' },
  ],
  favicons: ['/agent.svg'],
  npmClient: 'pnpm',
  publicPath: '/',
  hash: true,
  routes,
  // 演示数据由工作空间在浏览器中生成，不让 Mock 路由接管本地读取接口。
  mock: false,
  mfsu: false,
  devtool: process.env.NODE_ENV === 'development' ? 'eval' : false,
  jsMinifier: 'esbuild',
  // 各异步包单独封装压缩后的局部变量，避免页面切换时发生命名冲突。
  esbuildMinifyIIFE: true,
  plugins: [resolve(__dirname, 'local-access.ts')],
});
