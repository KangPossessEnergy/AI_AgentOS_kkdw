import express from 'express';
import { existsSync } from 'node:fs';
import { extname, resolve } from 'node:path';

import { localAccess } from './local';

const host = '127.0.0.1';
const port = Number(process.env.PORT || 4173);
const output = resolve('dist');
const index = resolve(output, 'index.html');

if (!existsSync(index)) throw new Error('请先构建前端，再启动预览。');

const app = express();
app.disable('x-powered-by');
app.set('env', 'production');
app.use(localAccess);
app.use('/api', (_req, res) => {
  res.status(404).json({ error: '接口不存在' });
});
app.use(express.static(output));

// 浏览器直接访问子路由时交给 Umi 渲染，缺失的资源仍返回 404。
app.get(/.*/, (req, res, next) => {
  if (extname(req.path) || !req.accepts('html')) return next();
  res.sendFile(index);
});

app.listen(port, host, error => {
  if (error) throw error;
  console.log(`Agent OS 看板预览 http://${host}:${port}`);
});
