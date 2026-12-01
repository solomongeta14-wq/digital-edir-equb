export interface SystemModuleDescriptor {
  order: number;
  key: string;
  name: string;
  status: 'active' | 'planned';
  routePrefix: string;
}

export const SYSTEM_MODULES: readonly SystemModuleDescriptor[] = [
  { order: 1, key: 'foundation', name: 'Project Foundation', status: 'active', routePrefix: '/health' },
  { order: 2, key: 'auth', name: 'Authentication & User Management', status: 'planned', routePrefix: '/auth' },
  { order: 3, key: 'organizations', name: 'Organization Management', status: 'planned', routePrefix: '/organizations' },
  { order: 4, key: 'member-dashboard', name: 'Member Dashboard', status: 'planned', routePrefix: '/member' },
  { order: 5, key: 'equb-admin', name: 'Equb Administration', status: 'planned', routePrefix: '/equb' },
  { order: 6, key: 'edir-admin', name: 'Edir Administration', status: 'planned', routePrefix: '/edir' },
  { order: 7, key: 'treasurer', name: 'Treasurer & Finance', status: 'planned', routePrefix: '/finance' },
  { order: 8, key: 'secretary', name: 'Secretary & Communication', status: 'planned', routePrefix: '/communication' },
  { order: 9, key: 'notifications', name: 'Notifications & Payment Integration', status: 'planned', routePrefix: '/notifications' },
  { order: 10, key: 'reports', name: 'Reports & Analytics', status: 'planned', routePrefix: '/reports' },
  { order: 11, key: 'super-admin', name: 'Super Admin Dashboard', status: 'planned', routePrefix: '/admin' },
  { order: 12, key: 'deployment', name: 'Testing & Deployment', status: 'planned', routePrefix: '/ops' },
];
