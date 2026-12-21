# 智能体执行占比

## 项目定位

统计所选周期的全部运行次数。找不到智能体的历史运行保留为“未关联”，确保占比分母与同期执行总数一致。圆弧和图例都可以打开对应的记录。

## 项目结构

- [index.tsx](./index.tsx) 统一筛选范围和高亮状态，[types.ts](./types.ts) 定义共享入参。
- [Donut.tsx](./Donut.tsx) 绘制圆弧和当前次数，[Legend.tsx](./Legend.tsx) 提供可用键盘选择的图例。
- [index.less](./index.less) 控制环形图大小和图例滚动区域。
- [demo.tsx](./demo.tsx) 用同一份内存快照演示选中智能体的日期范围。
