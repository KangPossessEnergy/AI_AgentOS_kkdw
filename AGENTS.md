# Agent OS 前端工程规则

以下规则适用于本仓库的 `web/`。项目注释统一使用中文，保留必要的代码标识符、编译指令和工具指令。只修改注释时，保持字符串、测试样例和业务逻辑不变。

## web工程规则

写代码前先阅读与任务相关的资料。

- 基础开发遵循 [.agents/frontend_rules](.agents/frontend_rules/) 中的 [项目规范](.agents/frontend_rules/project_rule.md)、[开发规范](.agents/frontend_rules/develop_rule.md) 和 [React 规范](.agents/frontend_rules/react_rule.md)。
- 按功能查阅 [组件规范](.agents/frontend_rules/component_rule.md)、[表单规范](.agents/frontend_rules/form_rule.md)、[表格规范](.agents/frontend_rules/table_rule.md) 和 [Umi Model 规范](.agents/frontend_rules/model_rule.md)。
- 选用 [web/docs/1.技术架构.png](web/docs/1.技术架构.png) 中对应的库。工程框架使用 Umi、React 和 TypeScript，基础组件使用 Ant Design，复杂表单和表格优先使用 ProComponents，日常交互动效使用 Motion。
- React 和 TypeScript 代码参考 [kk-code-style-frontend](.agents/skills/kk-code-style-frontend/SKILL.md)。撰写或整理前端注释时参考 [kangkangstylecodeannotationfrontend](.agents/skills/kangkangstylecodeannotationfrontend/SKILL.md)。技能中提到的 `web/rules/` 在本仓库对应 `.agents/frontend_rules/`。
- 评估性能上限时参考 [performance-ceiling-review](.agents/skills/performance-ceiling-review/SKILL.md)。

### 代码格式化

- 每次完成代码修改后，必须在交付前对本次新增或修改的每个代码文件执行「格式化文档」（VS Code 在 macOS 上的快捷键为 `⌥⇧F`），或使用等效的命令行格式化工具。格式化后若再次修改代码，需重新格式化对应文件。
- 优先使用项目已有的格式化配置。完成后检查变更差异，确认缩进、换行和空格一致，保留 KK 规范要求的导入顺序和注释位置。不要批量格式化无关文件或生成产物。

## 业务模块归属

- 新增或移动文件前，先找负责该业务的页面或模块。沿用现有目录和命名，出现独立页面或业务职责时再新建目录。
- 页面沿用 `smart.clip/web` 的 `PlanHosting` 组织方式。本仓库参考 [Workbench](web/src/pages/Workbench/)，入口使用 `index.tsx` 和 `index.less`，按需拆出 `components/`、`hooks/`、`constants/`、`types/`、`utils/` 和 `mock/`。
- 一个 TSX 文件聚焦一个主要组件。简单组件尽量控制在 200 行以内，接近 500 行时优先拆分。复杂组件达到 500 到 800 行时，先检查能否按职责拆分。行数是拆分参考，不要求写满。
- 跨页面复用的组件、Hooks、工具函数和接口类型分别放在 `web/src/components/`、`web/src/hooks/`、`web/src/utils/` 和 `web/src/types/`。请求按业务放在 `web/src/services/`，复用同源客户端和公共 HTTP 工具。
- 看板的本地数据接口保持只读。演示数据和本地数据分开，前端不读取根目录凭据。

## README.md 更新规则

目录变更时同步维护相关 README 的项目结构，沿用已有标题，目录注释写清各模块职责。README 只维护项目背景、项目定位、技术栈和项目结构，其他新增说明放在 `web/docs/`。

## 错题本

遇到可复用的问题，按「现象 → 原因 → 正确做法」追加一行。

- 页面只展示用户操作所需的信息，避免多余的解释性文字。
- 参考其他项目时只读其代码。修改其他仓库前先确认用户对目标仓库和操作的授权。
- 编辑一个配置字段后，其他数组的排版或长整数也变了 → 整份 JSON 重新序列化会改变格式和数值精度 → 按字段在原文中的位置局部替换，测试未编辑内容是否原样保留。
