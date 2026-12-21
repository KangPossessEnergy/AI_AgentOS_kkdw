/**
 * 智能体头像的离线用法。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';

import Avatar from './index';

/** 演示智能体头像在页面中的用法。 */
const AvatarDemo: React.FC = () => {
  return <span className="agent-name"><Avatar index={1} size={26} />开发工程师</span>;
};

export default AvatarDemo;
