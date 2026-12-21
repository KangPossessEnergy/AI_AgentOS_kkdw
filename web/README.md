# Agent OS 交互看板

使用 Node.js 22.12+ 和 pnpm。在仓库根目录运行以下命令。

```sh
pnpm install
pnpm dashboard
```

打开终端中显示的本机地址，默认是 [http://127.0.0.1:5173/](http://127.0.0.1:5173/)。看板可以独立运行，无需配置飞书。原来的 `pnpm dev` 和 `pnpm start` 仍然启动 Agent OS 主进程。

## 前端结构

应用使用 Umi 4、React 18 和 TypeScript。Umi 读取显式路由配置，布局通过 `Outlet` 提供工作空间上下文。页面按业务归属维护组件、类型和 Less 模块。Ant Design 提供中文主题和基础控件，ProForm 处理任务编辑，Motion 处理页面切换。

```text
web/
├── config/
│   ├── config.ts                Umi 构建与开发插件
│   ├── routes.ts                业务路由、默认地址与菜单数据
│   └── local-access.ts          开发服务的本地访问检查和只读接口
├── public/                      机器人图标和页头插画
├── server/                      本地文件读取、字段筛选和构建预览服务
├── src/
│   ├── app.ts                   中文区域设置与主题
│   ├── global.less              暖色变量和共享基础样式
│   ├── loading.tsx              页面与弹窗的加载状态
│   ├── layouts/                 侧栏 Left、顶栏 Header、内容区 Right
│   ├── components/              共享控件、RunTable、WorkspaceDialogs
│   ├── hooks/                   工作空间状态、浏览器偏好、本地加载
│   ├── pages/
│   │   ├── Workbench/           欢迎区、指标、执行趋势与智能体占比
│   │   ├── Agents/              智能体列表与累计统计
│   │   ├── Schedules/           任务及收藏共用的列表和筛选
│   │   └── RunHistory/          运行记录筛选与分页
│   ├── services/                Axios 同源客户端与 Dashboard 接口
│   ├── types/Dashboard/         智能体、任务和统计类型
│   ├── mock/                    可重复生成的演示数据
│   └── utils/                   时间、统计和查询参数转换
└── tests/                       统计逻辑、演示数据及路由参数测试
```

主入口跳转到 `/workbench`。其余页面可直接访问 `/agents`、`/schedules`、`/run_history` 和 `/favorites`。运行记录将智能体、任务、状态、起止日期和页码保存在查询参数中。例如 [只看失败记录](http://127.0.0.1:5173/run_history?status=failed)。

## 数据来源

点侧栏底部的空间名称或「偏好设置」，选择数据来源后保存。小屏幕先点左上角菜单。

- **演示数据**为默认选项。支持新建、编辑、暂停、启用、收藏和手动模拟运行。更改保存在当前浏览器，演示任务不会定时触发或向外部发送消息。
- **本地数据**只读。点击「刷新数据」重新加载记录。看板从仓库根目录读取 `config/bots.json`、`data/schedules.json` 和 `data/schedule-runs.json`。缺少机器人配置时使用 `config/bots.example.json`。看板不加载根目录的 `.env`，不读取自定义的 `BOTS_CONFIG` 路径。
- 本地接口 `GET /api/dashboard/local` 只接受来自本机的访问。任务名按提示词关键词归类，未识别的任务使用 ID 末四位区分。原始提示词、飞书标识、工作路径和错误原文不会传入浏览器。

## 查看记录

- 日期下拉菜单可切换到今天或有记录的日期。近 7 天都没有记录时，自动回顾最近一个有记录的日期。
- 统计按浏览器时区和运行开始日期计算。成功率是成功次数除以成功与失败次数之和。平均耗时使用已有结束时间的成功、失败记录。与前一天对比的百分比为相对变化。小折线显示截至所选日的 14 天趋势。
- 执行趋势和智能体占比可分别选择 7、14 或 30 天。点击「上周期」切换对比，点击指标、曲线日期或扇区查看相关记录。
- 按 `⌘ K` 或 `Ctrl K` 搜索智能体和任务，按 `Esc` 关闭弹窗。

## 验证与预览

```sh
pnpm dashboard:test
pnpm dashboard:build
pnpm dashboard:preview
```

首次打开项目时，可用 `pnpm --dir web run setup` 生成 Umi 类型。开发和构建命令会自动生成类型，`pnpm --dir web typecheck` 可单独校验。

`web/dist` 只包含静态前端资源。本机开发服务和 [构建预览](http://127.0.0.1:4173/) 共用只读接口。单独部署静态目录时可使用演示数据，需将业务页面地址回退至 `index.html`，以便刷新时恢复路由。

## 页头插画

通过内置 imagegen 生成，转换为 JPEG 后存放于 [public/morning.jpg](public/morning.jpg)。下方保留生成提示词。

<details>
<summary>查看原始提示词</summary>

```text
Use case: illustration-story
Asset type: ultrawide panoramic website header background illustration, full bleed edge to edge 3:1 aspect ratio, 2304 x 768. ONLY the artwork, no typography or interface.
Primary request: A charming, elegant warm illustrated mountain sunrise in apricot and tangerine with a small friendly white robot doing work outdoors. Polished, minimalist Japanese poster-style flat editorial vector illustration with a very fine paper grain, graphic flowing shapes, soft gradients and beautiful layered atmospheric perspective. 
Composition is critical: Panoramic landscape with an uncluttered huge light warm vanilla sky, sun and scenery in the middle, and the main subject on the RIGHT at x=77% of the canvas. Leave the LEFT QUARTER unoccupied, just light ivory sky fading to very pale mist. Keep the top 20 percent of the sky empty, no details. The robot is small in relation to the landscape, fits fully into the vertical middle 60% of the image. 
Subject: On a little hill at the right, ONE absolutely adorable small white round chibi robot sitting cross-legged typing on its open light cream laptop, looking left at its laptop in a three-quarter view, stubby limbs, rounded square dark chocolate face display with two friendly glowing yellow oval eyes, tiny single antenna with a tangerine ball, orange headset ear pads, a very small orange flower sticker on the back of its laptop. No text. Orange wildflower stems and dark burnt sienna leaves on either side, a couple of beautiful tall orange trees framing the far right edge. 
Scene: layers of flowing distant apricot peaks receding left into ivory mist, a pale river winding in the valley with glints of sunlight, graphic circle of light buttery yellow sun just above the horizon around x=45%, 3 tiny birds flying, a few long thin cream clouds, tangerine and rust orange rolling hills with tiny clusters of conifers, soft long morning shadows. Calm and spacious with a warm limited analogous palette, light and airy. Exquisite attention to silhouette, simplicity and negative space, avoid overdetailing.
Avoid: ANY text, letters, badges, watermarks, UI, frame or margins, neon colors, cool colors, photorealism, 3D render, thick outlines, humans, buildings.
```

</details>
