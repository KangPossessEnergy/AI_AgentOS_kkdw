# 执行趋势

## 项目定位

按看板结束日期截取连续的两个周期。实线表示当前周期，虚线表示上周期。鼠标悬停或键盘聚焦时显示同一位置的执行次数，激活日期按钮后打开当天记录。

## 项目结构

- [index.tsx](./index.tsx) 管理周期与对比开关，[types.ts](./types.ts) 说明坐标和交互参数。
- [Plot.tsx](./Plot.tsx) 统一两条曲线的纵轴范围。
- [DayTarget.tsx](./DayTarget.tsx) 提供每日明细入口与对照提示。
- [index.less](./index.less) 对齐刻度、标记点和日期按钮。
- [demo.tsx](./demo.tsx) 展示独立的周期切换和日期选择。
