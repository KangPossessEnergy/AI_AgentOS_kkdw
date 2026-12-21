---
name: kk-code-style-frontend
description: 按 KK 风格编写、整理或审查 React 和 TypeScript 前端源码。适用于用户指定 KK 风格，或要求统一 import 排序、页面组件定义与导出、Hooks 排列和普通函数写法的任务。
---

# KK 前端代码风格

在用户指定的代码范围内应用以下规则。整理现有代码时保留业务行为、Hooks 依赖和调用方使用的导出方式。

## 1. 导入

- 第三方依赖放在上方，项目内模块放在下方。项目别名与相对路径都属于项目内模块，类型导入按来源归组。两组之间空一行。
- 同组内按整条 `import` 语句的长度从短到长排列。同长度保留原顺序。多行导入按整条语句比较，保留适合阅读的换行。
- 保留有执行顺序要求的导入，包括样式覆盖、全局注册和 polyfill。

## 2. 页面组件

- 页面名用 PascalCase，在定义前写简短的中文用途注释，如 `// 首页`。用 `const Home: React.FC = () => { … };` 定义页面，有 Props 时用 `React.FC<HomeProps>`。
- 组件在文件末尾用 `export default Home;`。

## 3. 页面内顺序

按以下顺序组织页面组件：

1. `useState`
2. React 和框架提供的其他 Hooks，如 `useRef`、`useMemo`、`useLocation`、`useSearchParams`、`useOutletContext`
3. `useCallback`
4. 项目自定义 Hooks
5. `useEffect` 等副作用 Hooks
6. 派生变量、普通函数和 JSX 返回

依赖关系优先。派生变量放在首次读取前。比如先用 `useOutletContext` 取得账号上下文，再传入 `useCanvasData`；若 `useCallback` 的依赖数组用到自定义 Hook 返回的 `reset`，先调用该自定义 Hook，再定义回调。保持 Hooks 在组件顶层调用，保留有先后关系的副作用顺序。

## 4. 普通函数

普通函数默认用 `const update = () => { … };` 的箭头函数形式。给参数和返回值标注 TypeScript 类型。已有函数依赖声明提升、重载或动态 `this`、`arguments` 时，保留原声明形式。

## 首页示例

```tsx
import { useLocation } from "umi";
import React, { useCallback, useEffect, useState } from "react";

import styles from "./index.less";
import { useThemeMode } from "@/hooks/use-theme-mode";

// 首页
const Home: React.FC = () => {
  // 状态
  const [count, setCount] = useState(0);

  // 框架 Hooks
  const { pathname } = useLocation();

  // 回调
  const increment = useCallback((): void => {
    setCount(value => value + 1);
  }, []);

  // 自定义 Hooks
  const { mode } = useThemeMode();

  // 副作用
  useEffect(() => {
    document.title = `首页 · ${pathname}`;
  }, [pathname]);

  const label = `${mode} ${count}`;

  const update = (): void => {
    increment();
  };

  return (
    <button className={styles.home} type="button" onClick={update}>
      {label}
    </button>
  );
};

export default Home;
```
