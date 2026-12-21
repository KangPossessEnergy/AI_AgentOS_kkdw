/**
 * 侧栏在桌面收窄，在手机上临时覆盖工作区。
 * @author Codex
 * @date 2026-12-21
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

/** 桌面的折叠偏好和手机菜单的开关互相独立。 */
interface SidebarState {
  collapsed: boolean;
  mobileOpen: boolean;
  mainRef: RefObject<HTMLElement>; // 菜单打开时隔离后方工作区
  triggerRef: RefObject<HTMLButtonElement>; // 手机菜单入口
  closeRef: RefObject<HTMLButtonElement>; // 手机菜单打开后的首个焦点
  toggle: () => void;
  showMenu: () => void;
  closeMenu: () => void;
}

/**
 * 管理侧栏显示、菜单焦点和跨屏切换。
 *
 * @returns 布局需要绑定的元素引用、侧栏状态和开关操作。
 */
export const useSidebar = (): SidebarState => {
  const [collapsed, setCollapsed] = useState(false); // 桌面初次进入时显示完整菜单
  const [mobileOpen, setMobileOpen] = useState(false); // 手机菜单只在用户主动展开时显示
  const mainRef = useRef<HTMLElement>(null); // 顶栏和页面位于侧栏之外
  const triggerRef = useRef<HTMLButtonElement>(null); // 关闭菜单时把焦点还给入口
  const closeRef = useRef<HTMLButtonElement>(null); // 打开后可直接按回车关闭
  // 避免每次渲染都重新绑定断点和快捷键监听。
  const closeMenu = useCallback((): void => setMobileOpen(false), []);

  // 在浏览器绘制前隔离背景，关闭后先恢复工作区交互，再把焦点还给菜单入口。
  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!mobileOpen || !main) return;
    const trigger = triggerRef.current;
    main.inert = true;
    closeRef.current?.focus();
    return () => {
      main.inert = false;
      trigger?.focus({ preventScroll: true });
    };
  }, [mobileOpen]);

  // 横竖屏切换可能让遮罩消失，跨过侧栏断点时同步关闭菜单，卸载时停止监听。
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 901px)');
    desktop.addEventListener('change', closeMenu);
    return () => desktop.removeEventListener('change', closeMenu);
  }, [closeMenu]);

  // 在当前标签页内记住桌面侧栏的展开状态。
  const toggle = (): void => setCollapsed(value => !value);
  // 手机菜单不改变桌面侧栏的宽度。
  const showMenu = (): void => setMobileOpen(true);

  return { collapsed, mobileOpen, mainRef, triggerRef, closeRef, toggle, showMenu, closeMenu };
};
