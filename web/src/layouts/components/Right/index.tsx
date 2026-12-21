import React from 'react';
import { Alert } from 'antd';
import { Outlet, useLocation } from 'umi';
import { motion, useReducedMotion } from 'motion/react';

import styles from '../../index.less';
import type { WorkspaceContext } from '@/hooks/use-workspace';

interface RightProps {
  context: WorkspaceContext;
  openSettings: () => void;
}

// 路由切换时保留数据，只重置页面内部的临时输入。
const Right: React.FC<RightProps> = ({ context, openSettings }) => {
  const { pathname } = useLocation();
  const reducedMotion = useReducedMotion();
  const { error } = context.workspace;

  return (
    <motion.div key={pathname} className={styles.content}
      initial={reducedMotion ? false : { opacity: 0.6, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.16 }}>
      {error && <Alert type="warning" message={error} action={<button className="link" onClick={openSettings}>设置</button>} />}
      <Outlet context={context} />
    </motion.div>
  );
};

export { Right };
