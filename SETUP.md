# 第 29 节环境准备

## 只启动飞书「单任务开发者」

在 Agent OS 根目录执行。只启动 `pnpm dashboard` 时，Web 看板不会接收飞书消息。

1. 核对 `config/bots.json` 里 `developer1` 的 `workspace` 指向本机的 `smart.clip` 项目根目录，默认引擎为 `codex`。凭据由 `.env` 中的 `FEISHU_SING_DEVELOPER_APP_ID` 和 `FEISHU_SING_DEVELOPER_APP_SECRET` 提供。
2. 运行 `pnpm probe developer1` 检查目录、机器人身份和 WebSocket 握手。检查后立即断开，不能代替常驻服务。
3. 确认没有其他实例在接收同一应用的事件，再运行 `pnpm bot:developer1`。看到「飞书长连接已就绪」后保持进程运行。按 Ctrl+C 停止接收。
4. 在话题群里通过飞书的提及菜单选中机器人，发送一条新的 `@单任务开发者 /cd` 来确认工作区。收不到时核对应用已发布、机器人已入群、长连接订阅已启用、已订阅 `im.message.receive_v1`，并检查接收群内 @ 消息及回复卡片的权限。

单机器人模式只接收启动后用户明确 @ 它的文本或富文本消息。能向它发送这些消息的用户可以触发本机 Codex 在指定项目中工作，请仅将机器人加入受信任的群。此模式使用 `workspace-write`，不允许通过聊天切换目录或引擎，不加载团队调度和管理 API。会话单独保存在 `data/single/developer1/sessions.json`。修改工作区后重启，下一条任务会清除对应话题的旧 Codex 上下文。

完整团队仍由 `pnpm start` 启动，会恢复已有定时任务。切换到完整团队前先停止单机器人进程。

## 沿用上一节环境

本节在上一节完整模板基础上继续，不新增外部 Skill。先确认开发者的内部能力已经安装：

- `agent-browser` Skill 与 CLI
- `code-review-expert` Skill
- `implement-ticket` 项目 Skill

缺少时按上一节补装：

```bash
npx skills add vercel-labs/agent-browser --path skills/agent-browser
npm install -g agent-browser
agent-browser install
npx skills add sanyuan0704/sanyuan-skills --path skills/code-review-expert
```

## 保留飞书云文档能力

上一节使用飞书官方 `lark-cli` 与 `lark-doc` Skill 直接创建云文档，本节继续沿用。

## 安装 CLI 与官方 Skills

```bash
node --version
npx @larksuite/cli@latest install
lark-cli --version
npx skills add larksuite/cli -g -y
lark-cli skills read lark-doc
```

## 配置与用户授权

```bash
lark-cli config init --new
lark-cli auth login --domain docs
lark-cli auth status --json --verify
```

配置和登录命令会打开浏览器，请按页面提示完成飞书应用配置与用户授权。文档操作默认使用 `--as user`，凭证由 lark-cli 管理，不要写入项目 `.env`。

## 最小验证

```bash
lark-cli docs +create --as user --content '<title>Agent OS 测试文档</title><p>如果你能打开这份文档，说明 lark-doc 已经可以工作。</p>'
```

成功结果应满足 `ok: true`，并在 `data.document.url` 返回可打开的飞书文档链接。

后续更新 CLI 与官方 Skills 使用：

```bash
lark-cli update
```

安装完成后应能看到：

```text
.agents/skills/agent-browser/SKILL.md
.agents/skills/code-review-expert/SKILL.md
workspace-template/.agents/skills/implement-ticket/SKILL.md
```

## CLI 超时配置

Claude Code 与 Codex 的单次执行超时默认是 2 小时。长任务（实现、浏览器验收、代码审查）容易超过 10 分钟，建议按需调大：

```bash
CLAUDE_TIMEOUT_MS=7200000
CODEX_TIMEOUT_MS=7200000
```

两个 CLI 也可以统一使用 `CLI_TIMEOUT_MS` 配置，单位都是毫秒。

## 定时任务与 API 配置

第 28 节新增定时任务系统，计划保存在 `data/schedules.json`，运行记录保存在 `data/schedule-runs.json`，重启后自动恢复。

定时任务管理 API 默认监听：

```bash
http://localhost:3101/api/schedules
```

端口和可选鉴权 token 通过 `.env` 配置：

```bash
SCHEDULE_API_PORT=3101
SCHEDULE_API_TOKEN=
```

`SCHEDULE_API_TOKEN` 留空时不校验；设置后请求需要带 `x-api-token` 头。

## demo-server 与日志巡检配置

本节新增独立 `demo-server` 业务服务，用来产生可复现的结构化日志和故障。它是 workspace 的一部分，根目录执行一次 `pnpm install` 即可：

```bash
pnpm install
```

启动日志服务：

```bash
pnpm demo:server
```

制造故障流量：

```bash
pnpm demo:traffic --scenario error-spike
pnpm demo:traffic --scenario repeated-error
```

日志默认写入 `demo-server/logs/app.log`。巡检由服务项目自己的 `log-patrol` skill 驱动，skill 文件在 `demo-server/.agents/skills/log-patrol/SKILL.md`，日志怎么读、增量游标怎么维护、什么算异常、怎么通知和派活都由它定义。Agent OS 只负责到点把巡检任务交给 CEO 助理。

### 准备运维群 webhook

新建一个飞书群，添加自定义机器人，复制 webhook 地址。写入根目录 `.env`：

```bash
PATROL_WEBHOOK_URL=https://open.feishu.cn/open-apis/bot/v2/hook/xxx
```

同一个群里也要把开发者 bot 拉进来，webhook @ 它时它才能收到消息。Agent OS 对 bot 消息的处理是：消息里 @ 了哪个 bot，哪个 bot 就当新任务开工。

如果推送后没有出现 @，检查 Agent OS 是否已经重启并生成 `data/bot-identities.json`，再确认开发者 bot 在运维群里。

### 把开发者工作区指向 demo-server

开发者接手巡检修复时要在 demo-server 里干活。打开 `config/bots.json`，把 developer 的 `workspace` 改成 demo-server 目录，例如：

```json
"workspace": "/绝对路径/demo-server"
```

不改的话，开发者会在原业务工作区里找订单服务和 `logs/app.log`，会误报“故障不存在”。完成本节演示后，可以再改回原业务工作区。

### 创建巡检定时任务

Agent OS 启动后，在测试话题里发：

```text
@CEO助理 /schedule 每小时执行一次服务端日志巡检，demo-server 项目目录是 <绝对路径>/demo-server，巡检手册在 <绝对路径>/demo-server/.agents/skills/log-patrol/SKILL.md
```

CEO 助理会用 `schedule_manage`（action=add）创建一条每小时计划，工具回执会带回任务 id、规则和下一次执行时间。立即触发一次：

```text
@CEO助理 /schedule run <id>
```

巡检发现 warning 会推送到运维群；critical 会推送一条 @ 开发者的消息，开发者 bot 收到后直接开始干活。服务侧的增量游标和去重记录由 skill 自己维护，位于 `demo-server/.scratch/`。
