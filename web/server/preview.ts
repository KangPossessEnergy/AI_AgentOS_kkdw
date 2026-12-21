/**
 * 在本机预览已构建的看板，复用开发环境的只读数据接口。
 * @author Codex
 * @date 2026-12-21
 */
import express from 'express';
import { existsSync } from 'node:fs';
import { extname, resolve } from 'node:path';

import { localAccess } from './local';

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 4173);
const OUTPUT_DIR = resolve('dist');
const INDEX_HTML = resolve(OUTPUT_DIR, 'index.html');

// 缺少入口文件时直接退出，避免把未构建误报成页面不存在。
if (!existsSync(INDEX_HTML)) throw new Error('请先构建前端，再启动预览。');

const app = express();
app.disable('x-powered-by');
app.set('env', 'production');

// 先校验连接和处理数据请求，其他 API 不进入静态资源和页面回退逻辑。
app.use(localAccess);
app.use('/api', (_req, res) => {
  res.status(404).json({ error: '接口不存在' });
});
app.use(express.static(OUTPUT_DIR));

// 浏览器直接访问子路由时交给 Umi 渲染，缺失的资源仍返回 404。
app.get(/.*/, (req, res, next) => {
  if (extname(req.path) || !req.accepts('html')) return next();
  res.sendFile(INDEX_HTML);
});

app.listen(PORT, HOST, error => {
  if (error) throw error;
  console.log(`Agent OS 看板预览 http://${HOST}:${PORT}`);
});
