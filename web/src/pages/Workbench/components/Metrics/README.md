# 单日指标

## 项目定位

卡片展示所选日的执行次数、成功率、平均耗时和失败次数。上日数值为零或缺少对比数据时，变化率显示破折号。点击卡片时按指标的统计范围打开运行记录。

## 项目结构

- [index.tsx](./index.tsx) 按指标配置排列卡片，[types.ts](./types.ts) 约定组件入参。
- [MetricCard.tsx](./MetricCard.tsx) 处理数值单位、相对变化和明细入口。
- [Sparkline.tsx](./Sparkline.tsx) 在各自的值域内绘制近十四天的变化。
- [index.less](./index.less) 管理卡片配色与小屏布局。
- [demo.tsx](./demo.tsx) 使用内存快照核对点击后传出的筛选条件。
