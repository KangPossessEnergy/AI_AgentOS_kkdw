/**
 * 工作空间的页面内容区。
 * @author Codex
 * @date 2026-12-21
 */
import React from 'react';
import { Alert } from 'antd';
import { Outlet, useLocation } from 'umi';
import { motion, useReducedMotion } from 'motion/react';

import styles from '../../index.less';
import type { RightProps } from './types';
import { BOT_CONFIG_PATH } from '../../../../config/routes';

/**
 * 给当前路由传递工作区快照，加载失败时保留设置入口。
 *
 * @param props - 页面共用的数据、操作和设置入口。
 * @returns 使用路径作为标识的内容区，切换页面时重置页面内的临时输入。
 */
const Right: React.FC<RightProps> = ({ context, openSettings }) => {
  const { pathname } = useLocation();
  const reducedMotion = useReducedMotion(); // 尊重系统偏好，减少动态效果时跳过位移和淡入
  const { error } = context.workspace;

  return (
    <motion.div
      key={pathname}
      className={styles.content}
      initial={reducedMotion ? false : { opacity: 0.6, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16 }}
    >
      {/* Bot 配置只展示所选文件的错误，避免与看板快照的读取失败混淆。 */}
      {pathname !== BOT_CONFIG_PATH && error && (
        <Alert
          type="warning"
          message={error}
          action={
            <button type="button" className="link" onClick={openSettings}>
              设置
            </button>
          }
        />
      )}
      <Outlet context={context} />
    </motion.div>
  );
};

export default Right;
