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
  hash: true,
  routes,
  mock: false,
  mfsu: false,
  devtool: process.env.NODE_ENV === 'development' ? 'eval' : false,
  jsMinifier: 'esbuild',
  esbuildMinifyIIFE: true,
  plugins: [resolve(__dirname, 'local-access.ts')],
});
