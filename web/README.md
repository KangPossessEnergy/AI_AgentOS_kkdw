# Agent OS 交互看板

## 项目背景

Agent OS 在本机保存智能体配置、定时任务和执行结果。看板将这三组记录关联起来，便于按日期、任务和智能体回看执行情况。

## 项目定位

看板能独立运行。演示模式在浏览器中模拟任务，本地模式只读已有记录。飞书实况页独立展示单任务开发者收到的消息、执行过程和回复。Bot 配置页默认读写当前仓库的 `config/bots.json`，也支持打开其他本地配置并保存到所选文件。启动、数据来源和验证步骤见[使用与验证](docs/使用与验证.md)。

## 技术栈

- Umi 4、React 18 和 TypeScript 负责路由、布局与数据模型。
- Ant Design、ProForm、ProTable、Less Modules 和 Motion 负责界面与交互，详见[技术架构图](docs/1.技术架构.png)。
- Axios 请求同源接口，EventSource 订阅运行记录。Node.js 和 Zod 在服务端读取并校验本机快照。
- Bot 配置页通过本机服务或浏览器文件系统访问 API 保存文件，使用 jsonc-parser 定位改动的字段。
- Node Test Runner、React Testing Library 和 jsdom 用于离线回归。

## 前端结构

组件的输入约定和离线用法放在各自的 `types.ts` 与 `demo.tsx`。可参考[运行记录表格](src/components/RunTable/README.md)、[工作空间弹窗](src/components/WorkspaceDialogs/README.md)和[执行趋势](src/pages/Workbench/components/Trend/README.md)。[页头插画](docs/页头插画.md)单独记录素材来源。

```text
web/
├── config/
│   ├── config.ts                Umi 构建与开发插件
│   ├── routes.ts                业务路由、默认地址与菜单数据
│   └── local-access.ts          开发服务的本机接口中间件
├── docs/                        前端技术架构图和专项文档
├── public/                      机器人图标和页头插画
├── server/                      看板数据读取、Bot 配置保存和构建预览服务
│   ├── local.ts                 本机同源检查、只读数据与配置操作的路由
│   ├── bot-config.ts            配置摘要、更新字段校验和系统选定文件的临时授权
│   ├── bot-config-store.ts      配置版本检查与原子写回
│   ├── activity.ts              校验团队与独立入口共用的开发者快照和心跳
│   ├── activity-stream.ts       多标签页共享的 SSE 实时推送
│   └── workspace-directory.ts   本机系统工作区与 JSON 文件选择器
├── src/
│   ├── app.ts                   中文区域设置与主题
│   ├── global.less              暖色变量和共享基础样式
│   ├── loading.tsx              页面与弹窗的加载状态
│   ├── layouts/
│   │   ├── components/          侧栏 Left、顶栏 Header、内容区 Right
│   │   └── hooks/               菜单焦点、快捷键、路由与弹窗切换
│   ├── components/
│   │   ├── RunTable/            工作台摘要和运行历史共用的 ProTable
│   │   ├── WorkspaceDialogs/    搜索、通知、详情、任务编辑和工作空间设置
│   │   └── index.ts             头像、空态、收藏、弹窗、选择框和状态标签的统一入口
│   ├── constants/               日期格式与智能体配色
│   ├── hooks/                   统计日期、浏览器偏好、本地请求、实时订阅、路由上下文
│   ├── models/dashboard.ts      演示改动、数据源切换、收藏和通知已读状态
│   ├── pages/
│   │   ├── Workbench/           欢迎区、指标、执行趋势和占比组件及图表计算
│   │   ├── Activity/
│   │   │   ├── components/      机器人连接、消息列表、执行时间线和最终答复
│   │   │   │   └── RunDetail/   Operations 按命令和文件筛选，FilePatch 展示逐文件差异
│   │   │   ├── hooks/           筛选、固定记录和跟随最新消息
│   │   │   └── utils/           状态文案、时间格式、搜索和 patch.ts 补丁行解析
│   │   ├── Agents/              智能体列表与累计统计
│   │   ├── BotConfig/
│   │   │   ├── components/BotRow/ 单个 Bot 的工作区、引擎、角色和提示词设置
│   │   │   ├── hooks/           文件切换、未保存标记和目录选择
│   │   │   └── utils/           浏览器文件句柄读写和表单差异提取
│   │   ├── Schedules/           任务和收藏列表，共用 components/TaskItem/
│   │   └── RunHistory/          运行历史与分页，components/RunFilters/ 维护筛选栏
│   ├── services/                Axios 同源客户端、Dashboard 数据、BotConfig 配置操作及 Activity 订阅
│   ├── types/                   看板、账号和实况类型，记录格式共用根目录 shared/activity.d.ts
│   ├── mock/                    可重复生成的演示数据
│   └── utils/
│       ├── index.ts             URL 参数、GUID、日期与时长格式化
│       ├── http.ts              HTTP 请求与业务回执校验
│       ├── bot-config.ts        看板与本机服务共用的配置校验和 JSON 字段更新
│       ├── integration-access.ts 联调状态与只读原因
│       ├── local-storage.ts     账号缓存与看板偏好
│       ├── mitt.ts              跨组件事件总线
│       ├── toast.ts             加载提示
│       ├── activity.ts          将飞书触发的任务与本地运行记录按时间合并
│       ├── dashboard.ts         运行记录聚合与日期分组
│       └── history-query.ts     运行记录筛选与查询参数转换
└── tests/                       统计、路由、请求、公共组件和工作空间的离线测试
```
