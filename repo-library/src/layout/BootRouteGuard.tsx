/**
 * Hydration-Safe & Anti-Loop Boot Route Guard Component
 * Waits for session/fingerprint verification before redirecting so neither the
 * public landing screen nor protected dashboards flash erroneously, and blocks
 * infinite redirect loops via target-equality and cycle-history checks.
 */
import React, { useEffect, useMemo, useRef } from 'react';
import {
  resolveBootRouteTransition,
  type AuthHydrationStatus,
  type BootRouteDecision,
  type BootSessionSnapshot,
  type CrossRolePolicy,
  type RoleRouteBinding,
} from '../security/boot-router.js';

export interface UseBootSessionRouterOptions {
  readonly currentUrl: string;
  readonly hydrationStatus: AuthHydrationStatus;
  readonly session: BootSessionSnapshot | null;
  readonly roleBindings: ReadonlyArray<RoleRouteBinding>;
  readonly crossRolePolicy?: CrossRolePolicy;
  readonly onNavigate: (nextUrl: string) => void;
}

export function useBootSessionRouter({
  currentUrl,
  hydrationStatus,
  session,
  roleBindings,
  crossRolePolicy = 'forbid_403',
  onNavigate,
}: UseBootSessionRouterOptions): BootRouteDecision {
  const recentRedirectsRef = useRef<string[]>([]);

  const decision = useMemo(
    () =>
      resolveBootRouteTransition({
        urlOrPath: currentUrl,
        hydrationStatus,
        session,
        roleBindings,
        crossRolePolicy,
      }),
    [currentUrl, hydrationStatus, session, roleBindings, crossRolePolicy],
  );

  useEffect(() => {
    if (decision.kind !== 'redirect') {
      recentRedirectsRef.current = [];
      return;
    }
    if (decision.targetPath === decision.currentPath) {
      return;
    }
    const edgeKey = `${decision.currentPath}->${decision.targetPath}`;
    if (recentRedirectsRef.current.includes(edgeKey)) {
      return;
    }
    recentRedirectsRef.current = [...recentRedirectsRef.current.slice(-4), edgeKey];
    onNavigate(decision.targetPath);
  }, [decision, onNavigate]);

  return decision;
}

export interface BootRouteGuardProps extends UseBootSessionRouterOptions {
  readonly renderHydrating?: () => React.ReactNode;
  readonly renderPublic: (decision: BootRouteDecision) => React.ReactNode;
  readonly renderAuth: (decision: BootRouteDecision) => React.ReactNode;
  readonly renderDashboard: (decision: BootRouteDecision) => React.ReactNode;
  readonly renderForbidden: (decision: BootRouteDecision) => React.ReactNode;
  readonly renderNotFound: (decision: BootRouteDecision) => React.ReactNode;
}

export const BootRouteGuard: React.FC<BootRouteGuardProps> = ({
  renderHydrating,
  renderPublic,
  renderAuth,
  renderDashboard,
  renderForbidden,
  renderNotFound,
  ...routerOptions
}) => {
  const decision = useBootSessionRouter(routerOptions);

  if (decision.kind === 'hydrating' || decision.kind === 'redirect') {
    if (renderHydrating) {
      return <>{renderHydrating()}</>;
    }
    return (
      <div
        dir="rtl"
        role="status"
        aria-live="polite"
        className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 py-16 text-center"
      >
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--color-primary)] border-t-transparent" />
        <p className="text-sm font-semibold text-[var(--color-text)]">
          جارٍ التحقق من الجلسة وتوجيهك للمسار المناسب...
        </p>
      </div>
    );
  }

  switch (decision.kind) {
    case 'render_public':
      return <>{renderPublic(decision)}</>;
    case 'render_auth':
      return <>{renderAuth(decision)}</>;
    case 'render_dashboard':
      return <>{renderDashboard(decision)}</>;
    case 'forbidden_403':
      return <>{renderForbidden(decision)}</>;
    case 'not_found_404':
    default:
      return <>{renderNotFound(decision)}</>;
  }
};
