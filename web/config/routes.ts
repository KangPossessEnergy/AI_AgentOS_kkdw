// 菜单与路由共用路径，避免修改页面地址后导航失效。
export const DEFAULT_PAGE_PATH = '/workbench';
export const HISTORY_PATH = '/run_history';
export const FAVORITES_PATH = '/favorites';

export const businessRoutes = [
  { name: '工作台', path: DEFAULT_PAGE_PATH, component: '@/pages/Workbench', icon: 'home' },
  { name: '智能体', path: '/agents', component: '@/pages/Agents', icon: 'agents' },
  { name: '定时任务', path: '/schedules', component: '@/pages/Schedules', icon: 'tasks' },
  { name: '运行记录', path: HISTORY_PATH, component: '@/pages/RunHistory', icon: 'history' },
  { name: '我的收藏', path: FAVORITES_PATH, component: '@/pages/Schedules', icon: 'saved' },
] as const;

export const routes = [
  { path: '/', redirect: DEFAULT_PAGE_PATH, layout: false },
  ...businessRoutes,
  { path: '/*', redirect: DEFAULT_PAGE_PATH, layout: false },
];

export const menuData = businessRoutes.map(({ name, path, icon }) => ({ label: name, path, icon }));
