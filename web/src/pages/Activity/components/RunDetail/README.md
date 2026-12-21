# 飞书消息详情

## 项目定位

按运行快照展示收到的飞书消息、Codex 操作、时间线和最终回复。只显示看板返回的文本，不执行命令，也不访问工作区。文件数量按路径去重，同一文件的多次修改按执行顺序各自显示。

## 项目结构

- [组件入口](index.tsx) 组合[时间线](Timeline.tsx)、[耗时](Elapsed.tsx)和[最终回复](Reply.tsx)，同步中断后停止估算。
- [操作明细](Operations.tsx) 用[工具栏](OperationToolbar.tsx)切换命令和文件。时间线折叠时仍可查看明细。
- [命令](Command.tsx) 展示执行结果与退出码。[复制按钮](CopyButton.tsx)供命令和回复共用。
- [文件补丁](FilePatch.tsx) 默认展开最近一次可见的差异。[行解析](../../utils/patch.ts)按区块统计可见增删行，缺少明确行号时保留空白。
- [详情样式](index.less) 与[明细样式](operations.less)管理状态、代码显示和小屏换行。
- [输入约定](types.ts) 与[离线示例](demo.tsx)提供组件的调用方式。
