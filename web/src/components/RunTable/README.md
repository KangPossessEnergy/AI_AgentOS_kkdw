# 运行记录表格

## 项目定位

工作台和运行记录页使用同一份列定义。调用方传入已排序的记录，决定筛选范围和页码，并负责打开详情。工作台摘要只取前五条，历史页展示传入的整页记录。没有关联任务的历史记录仍可查看。

## 技术栈

React、TypeScript、Ant Design ProTable 和 Less Modules。小屏幕沿用相同的表格数据和任务名按钮，每条记录分两行排列。

## 项目结构

| 文件 | 职责 |
| --- | --- |
| [index.tsx](./index.tsx) | 导出完整表格和工作台摘要 |
| [types.ts](./types.ts) | 定义团队、记录和交互回调 |
| [RunTable.tsx](./RunTable.tsx) | 生成列定义和行详情操作 |
| [Recent.tsx](./Recent.tsx) | 截取工作台摘要并提供查看全部入口 |
| [index.less](./index.less) | 设置列宽、交互状态与小屏布局 |
| [demo.tsx](./demo.tsx) | 离线展示示例数据与详情回调 |
