import type { LocalizedText } from '../types/common.types.js';
import type { PermissionKey } from '../types/user-rbac.types.js';

export type NavigationZone = 'PUBLIC' | 'AUTH' | 'LEGAL' | 'DASHBOARD';
export interface NavGraphNode {
  readonly id: string; readonly path: string; readonly parentId: string | null; readonly zone: NavigationZone;
  readonly label: LocalizedText; readonly indexable: boolean; readonly requiredPermission?: PermissionKey;
  readonly showInHeader?: boolean; readonly showInSidebar?: boolean; readonly showInFooter?: boolean;
}

export const DEFAULT_NAVIGATION_GRAPH: ReadonlyArray<NavGraphNode> = [
  { id: 'home', path: '/', parentId: null, zone: 'PUBLIC', label: { ar: 'الرئيسية', en: 'Home' }, indexable: true, showInHeader: true, showInFooter: true },
  { id: 'about', path: '/about', parentId: 'home', zone: 'PUBLIC', label: { ar: 'من نحن', en: 'About' }, indexable: true, showInHeader: true, showInFooter: true },
  { id: 'pricing', path: '/pricing', parentId: 'home', zone: 'PUBLIC', label: { ar: 'الباقات', en: 'Pricing' }, indexable: true, showInHeader: true, showInFooter: true },
  { id: 'faq', path: '/faq', parentId: 'home', zone: 'PUBLIC', label: { ar: 'الأسئلة الشائعة', en: 'FAQ' }, indexable: true, showInHeader: true, showInFooter: true },
  { id: 'contact', path: '/contact', parentId: 'home', zone: 'PUBLIC', label: { ar: 'تواصل معنا', en: 'Contact' }, indexable: true, showInHeader: true, showInFooter: true },
  { id: 'terms', path: '/terms', parentId: 'home', zone: 'LEGAL', label: { ar: 'شروط الاستخدام', en: 'Terms' }, indexable: true, showInFooter: true },
  { id: 'privacy', path: '/privacy', parentId: 'home', zone: 'LEGAL', label: { ar: 'الخصوصية', en: 'Privacy' }, indexable: true, showInFooter: true },
  { id: 'cookies', path: '/cookies', parentId: 'home', zone: 'LEGAL', label: { ar: 'الكوكيز', en: 'Cookies' }, indexable: true, showInFooter: true },
  { id: 'dashboard', path: '/dashboard', parentId: 'home', zone: 'DASHBOARD', label: { ar: 'لوحة التحكم', en: 'Dashboard' }, indexable: false, showInSidebar: true },
  { id: 'profile', path: '/dashboard/profile', parentId: 'dashboard', zone: 'DASHBOARD', label: { ar: 'الملف الشخصي', en: 'Profile' }, indexable: false, showInSidebar: true },
];

export function resolveBreadcrumbTrail(currentPath: string, graph: ReadonlyArray<NavGraphNode> = DEFAULT_NAVIGATION_GRAPH): NavGraphNode[] {
  const byId = new Map(graph.map((n) => [n.id, n]));
  let cur = graph.find((n) => n.path === currentPath);
  const trail: NavGraphNode[] = [];
  const seen = new Set<string>();
  while (cur && !seen.has(cur.id)) { seen.add(cur.id); trail.unshift(cur); cur = cur.parentId ? byId.get(cur.parentId) : undefined; }
  return trail;
}
