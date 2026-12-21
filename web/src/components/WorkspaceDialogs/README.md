# 工作区弹窗

## 组件定位

工作台、团队、任务和运行记录共用一个弹窗入口。布局保留数据和跳转状态，每次只展示当前面板。展示搜索、通知和详情时无需加载表单，首次进入编辑或设置时再加载 ProForm。

## 目录结构

| 文件 | 职责 |
| --- | --- |
| `index.tsx`、`types.ts` | 按 `Panel` 选择面板，约定工作区、保存和跳转回调 |
| `SearchDialog.tsx`、`AlertsDialog.tsx` | 从当前工作区的搜索结果和最近失败记录进入详情 |
| `AgentDetail.tsx`、`TaskDetail.tsx`、`RunDetail.tsx` | 展示智能体、计划与运行记录之间的关联，按数据源决定可用操作 |
| `TaskEditor.tsx`、`SettingsDialog.tsx` | 校验演示计划和工作空间设置，确认后通过回调提交 |
| `index.less` | 约束列表滚动区域，处理长名称和小屏表单样式 |
| `demo.tsx` | 由宿主传入工作区，用搜索示范跨面板跳转和关闭 |
