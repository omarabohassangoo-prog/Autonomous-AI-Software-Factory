/**
 * Layout module barrel exports — includes standardized Core Page Shell
 * (AppHead, AppHeader, AppBody, AppFooter, AppShell) and legacy layout helpers.
 */
export * from './navigation.graph.js';
export { SeoHead, type SeoHeadProps } from './SeoHead.js';
export { Breadcrumbs } from './Breadcrumbs.js';
export { Header } from './Header.js';
export { Sidebar } from './Sidebar.js';
export { Footer } from './Footer.js';

export { AppHead, type AppHeadProps, type FontPreloadSlot } from './AppHead.js';
export { AppHeader, type AppHeaderProps, type AppHeaderUser } from './AppHeader.js';
export { AppBody, type AppBodyProps } from './AppBody.js';
export { AppFooter, type AppFooterProps, type SocialLinkItem } from './AppFooter.js';
export { AppShell, type AppShellProps } from './AppShell.js';
export {
  BootRouteGuard,
  useBootSessionRouter,
  type BootRouteGuardProps,
  type UseBootSessionRouterOptions,
} from './BootRouteGuard.js';
