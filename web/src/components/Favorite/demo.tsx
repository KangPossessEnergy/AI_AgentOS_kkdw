/**
 * 收藏按钮的离线用法。
 * @author Codex
 * @date 2026-12-21
 */
import React, { useState } from 'react';

import Favorite from './index';

/** 演示收藏按钮在页面中的用法。 */
const FavoriteDemo: React.FC = () => {
  const [saved, setSaved] = useState(false); // 仅在示例中切换，不写入看板收藏
  return <Favorite saved={saved} toggle={() => setSaved(value => !value)} />;
};

export default FavoriteDemo;
