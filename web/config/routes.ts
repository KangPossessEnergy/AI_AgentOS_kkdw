/**
 * 工作空间路由和侧栏菜单共用页面路径，避免菜单与直接访问的地址不一致。
 * @author Codex
 * @date 2026-12-21
 */
export const DEFAULT_PAGE_PATH = '/workbench';
export const ACTIVITY_PATH = '/developer1';
export const BOT_CONFIG_PATH = '/bot_config';
export const HISTORY_PATH = '/run_history';
export const FAVORITES_PATH = '/favorites';

/**
 * 飞书实况和 Bot 配置各自提供页面操作，隐藏顶栏操作时同步停用搜索快捷键。
 * @param pathname - 当前页面的路由路径。
 * @returns 是否使用工作空间的通用操作。
 */
export const hasWorkspaceActions = (pathname: string): boolean =>
  pathname !== ACTIVITY_PATH && pathname !== BOT_CONFIG_PATH;

// 收藏页与定时任务页共用页面组件，由路径决定是否只展示收藏。
const BUSINESS_ROUTES = [
  { name: '工作台', path: DEFAULT_PAGE_PATH, component: '@/pages/Workbench', icon: 'home' },
  { name: '飞书实况', path: ACTIVITY_PATH, component: '@/pages/Activity', icon: 'activity' },
  { name: '智能体', path: '/agents', component: '@/pages/Agents', icon: 'agents' },
  { name: 'Bot 配置', path: BOT_CONFIG_PATH, component: '@/pages/BotConfig', icon: 'botConfig' },
  { name: '定时任务', path: '/schedules', component: '@/pages/Schedules', icon: 'tasks' },
  { name: '运行记录', path: HISTORY_PATH, component: '@/pages/RunHistory', icon: 'history' },
  { name: '我的收藏', path: FAVORITES_PATH, component: '@/pages/Schedules', icon: 'saved' },
] as const;

// 首页与未知地址都转到工作台，重定向本身无需挂载工作空间布局。
const ROUTES = [
  { path: '/', redirect: DEFAULT_PAGE_PATH, layout: false },
  ...BUSINESS_ROUTES,
  { path: '/*', redirect: DEFAULT_PAGE_PATH, layout: false },
];

// 侧栏仅展示业务页面，不包含入口和兜底重定向。
const MENU_DATA = BUSINESS_ROUTES.map(({ name, path, icon }) => ({ label: name, path, icon }));

export { BUSINESS_ROUTES as businessRoutes, ROUTES as routes, MENU_DATA as menuData };
