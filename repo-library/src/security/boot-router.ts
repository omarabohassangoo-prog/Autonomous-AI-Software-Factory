/**
 * Boot Routing, Role-Aware Entry Redirect & Strict Cross-Role Route Guard
 * Enforces public-first boot for guests, automatic role dashboard redirect for
 * authenticated sessions, safe relative-only return_to preservation,
 * ?public_view=1 preview bypass, hydration-safe anti-flash state, and zero redirect loops.
 */

export type AuthHydrationStatus = 'hydrating' | 'guest' | 'authenticated';
export type CrossRolePolicy = 'forbid_403' | 'redirect_own';

export interface RoleRouteBinding {
  readonly roleKey: string;
  readonly roleSlug?: string;
  readonly roleLabelAr: string;
  readonly dashboardPath: string;
}

export interface BootSessionSnapshot {
  readonly authenticated: boolean;
  readonly userId: string;
  readonly displayName: string;
  readonly activeRole: string;
  readonly expiresAt: string;
  readonly fingerprintValid: boolean;
  readonly availableRoles?: ReadonlyArray<{ readonly key: string; readonly labelAr: string; readonly labelEn: string }>;
}

export type BootRouteDecisionKind =
  | 'hydrating'
  | 'render_public'
  | 'render_auth'
  | 'render_dashboard'
  | 'redirect'
  | 'forbidden_403'
  | 'not_found_404';

export interface BootRouteDecision {
  readonly kind: BootRouteDecisionKind;
  readonly currentPath: string;
  readonly targetPath: string;
  readonly reason: string;
  readonly safeReturnTo: string | null;
  readonly matchedDashboardRole: string | null;
}

export interface ResolveBootRouteInput {
  readonly urlOrPath: string;
  readonly hydrationStatus: AuthHydrationStatus;
  readonly session: BootSessionSnapshot | null;
  readonly roleBindings: ReadonlyArray<RoleRouteBinding>;
  readonly crossRolePolicy?: CrossRolePolicy;
  readonly nowMs?: number;
}

const AUTH_ENTRY_PREFIXES: ReadonlyArray<string> = [
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-otp',
  '/2fa',
  '/auth',
];

const PUBLIC_ROUTE_PREFIXES: ReadonlyArray<string> = [
  '/about',
  '/services',
  '/pricing',
  '/faq',
  '/contact',
  '/terms',
  '/privacy',
  '/cookies',
  '/refund-policy',
  '/acceptable-use',
];

const ADMIN_ALLOWED_SLUGS: ReadonlySet<string> = new Set(['admin', 'super-admin']);

export function toRoleSlug(roleKey: string): string {
  return (
    roleKey
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'role'
  );
}

export function normalizePathname(rawPathname: string): string {
  const withoutHash = rawPathname.split('#')[0] ?? '/';
  const pathOnly = (withoutHash.split('?')[0] ?? '/').trim() || '/';
  const ensured = pathOnly.startsWith('/') ? pathOnly : `/${pathOnly}`;
  if (ensured.length > 1 && ensured.endsWith('/')) {
    return ensured.slice(0, -1);
  }
  return ensured;
}

export function splitUrlParts(urlOrPath: string): { readonly pathname: string; readonly search: string } {
  const withoutHash = urlOrPath.split('#')[0] ?? '/';
  const qIndex = withoutHash.indexOf('?');
  if (qIndex === -1) {
    return { pathname: normalizePathname(withoutHash), search: '' };
  }
  return {
    pathname: normalizePathname(withoutHash.slice(0, qIndex)),
    search: withoutHash.slice(qIndex),
  };
}

export function isPublicViewBypass(search: string): boolean {
  if (!search) return false;
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const flag = params.get('public_view');
  return flag === '1' || flag === 'true';
}

export function isAuthEntryPath(rawPathname: string): boolean {
  const pathname = normalizePathname(rawPathname);
  return AUTH_ENTRY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function isPublicRoutePath(rawPathname: string): boolean {
  const pathname = normalizePathname(rawPathname);
  if (pathname === '/') return true;
  return PUBLIC_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function extractDashboardRoleSlug(rawPathname: string): string | null {
  const pathname = normalizePathname(rawPathname);
  if (!pathname.startsWith('/dashboard/')) return null;
  const rest = pathname.slice('/dashboard/'.length);
  const segment = rest.split('/')[0]?.trim() ?? '';
  return segment ? segment.toLowerCase() : null;
}

/**
 * Validates and normalizes relative-only post-login return_to targets.
 * Blocks protocol-relative (//), scheme URLs (http:, javascript:, data:), backslashes,
 * control characters, and self-referential auth routes to guarantee zero open-redirect or loops.
 */
export function sanitizeReturnTo(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return null;
  if (/[\u0000-\u001f\u007f\\]/.test(trimmed)) return null;
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;

  let decodedPrefix = '';
  try {
    decodedPrefix = decodeURIComponent(trimmed);
  } catch {
    return null;
  }
  if (!decodedPrefix.startsWith('/') || decodedPrefix.startsWith('//') || /\\/.test(decodedPrefix)) {
    return null;
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(decodedPrefix)) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed, 'https://local.invalid');
  } catch {
    return null;
  }
  if (parsed.origin !== 'https://local.invalid') return null;

  const cleanPath = normalizePathname(parsed.pathname);
  if (isAuthEntryPath(cleanPath) || cleanPath === '/403' || cleanPath === '/404' || cleanPath === '/500') {
    return null;
  }

  const nextParams = new URLSearchParams(parsed.search);
  nextParams.delete('return_to');
  const nextQuery = nextParams.toString();
  return nextQuery ? `${cleanPath}?${nextQuery}` : cleanPath;
}

export function isSessionActiveAndValid(
  session: BootSessionSnapshot | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!session || !session.authenticated) return false;
  if (!session.userId.trim() || !session.activeRole.trim()) return false;
  if (!session.fingerprintValid) return false;
  const expMs = Date.parse(session.expiresAt);
  if (!Number.isFinite(expMs) || expMs <= nowMs) return false;
  return true;
}

export function resolveRoleDashboardPath(
  roleKey: string,
  roleBindings: ReadonlyArray<RoleRouteBinding>,
): string {
  const normalizedKey = roleKey.trim().toLowerCase();
  const slug = toRoleSlug(roleKey);
  const matched = roleBindings.find(
    (b) =>
      b.roleKey.trim().toLowerCase() === normalizedKey ||
      toRoleSlug(b.roleSlug ?? b.roleKey) === slug,
  );
  return matched ? normalizePathname(matched.dashboardPath) : `/dashboard/${slug}`;
}

function isTargetAllowedForRole(
  targetUrl: string,
  activeRole: string,
): boolean {
  const pathname = normalizePathname(targetUrl);
  const ownSlug = toRoleSlug(activeRole);
  if (pathname.startsWith('/dashboard/')) {
    const slug = extractDashboardRoleSlug(pathname);
    return slug === ownSlug;
  }
  if (pathname.startsWith('/admin')) {
    return ADMIN_ALLOWED_SLUGS.has(ownSlug);
  }
  return true;
}

export function resolveBootRouteTransition(input: ResolveBootRouteInput): BootRouteDecision {
  const { pathname, search } = splitUrlParts(input.urlOrPath);
  const fullCurrent = search ? `${pathname}${search}` : pathname;
  const crossRolePolicy: CrossRolePolicy = input.crossRolePolicy ?? 'forbid_403';

  if (input.hydrationStatus === 'hydrating') {
    return {
      kind: 'hydrating',
      currentPath: fullCurrent,
      targetPath: pathname,
      reason: 'waiting_for_session_hydration',
      safeReturnTo: null,
      matchedDashboardRole: null,
    };
  }

  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const safeReturnTo = sanitizeReturnTo(params.get('return_to'));
  const sessionValid = isSessionActiveAndValid(input.session, input.nowMs);

  if (sessionValid && input.session) {
    const ownRoleKey = input.session.activeRole;
    const ownSlug = toRoleSlug(ownRoleKey);
    const ownDashboard = resolveRoleDashboardPath(ownRoleKey, input.roleBindings);

    // 1. Authenticated user at "/" -> auto-redirect to role dashboard unless ?public_view=1
    if (pathname === '/') {
      if (isPublicViewBypass(search)) {
        return {
          kind: 'render_public',
          currentPath: fullCurrent,
          targetPath: '/',
          reason: 'authenticated_public_view_preview',
          safeReturnTo: null,
          matchedDashboardRole: ownRoleKey,
        };
      }
      return {
        kind: 'redirect',
        currentPath: fullCurrent,
        targetPath: ownDashboard,
        reason: 'authenticated_boot_to_role_dashboard',
        safeReturnTo: null,
        matchedDashboardRole: ownRoleKey,
      };
    }

    // 2. Authenticated user hitting /login, /register, /auth/* -> redirect to safe return_to or role dashboard
    if (isAuthEntryPath(pathname)) {
      const candidateTarget =
        safeReturnTo && isTargetAllowedForRole(safeReturnTo, ownRoleKey)
          ? safeReturnTo
          : ownDashboard;
      return {
        kind: 'redirect',
        currentPath: fullCurrent,
        targetPath: candidateTarget,
        reason: 'authenticated_auth_entry_redirect',
        safeReturnTo: null,
        matchedDashboardRole: ownRoleKey,
      };
    }

    // 3. Generic /dashboard index -> redirect straight to /dashboard/{role_slug}
    if (pathname === '/dashboard') {
      return {
        kind: 'redirect',
        currentPath: fullCurrent,
        targetPath: ownDashboard,
        reason: 'generic_dashboard_to_role_dashboard',
        safeReturnTo: null,
        matchedDashboardRole: ownRoleKey,
      };
    }

    // 4. Role dashboard routes -> strict cross-role RBAC guard
    if (pathname.startsWith('/dashboard/')) {
      const targetSlug = extractDashboardRoleSlug(pathname);
      if (targetSlug && targetSlug !== ownSlug) {
        if (crossRolePolicy === 'redirect_own') {
          return {
            kind: 'redirect',
            currentPath: fullCurrent,
            targetPath: ownDashboard,
            reason: 'cross_role_redirect_to_own_dashboard',
            safeReturnTo: ownDashboard,
            matchedDashboardRole: ownRoleKey,
          };
        }
        return {
          kind: 'forbidden_403',
          currentPath: fullCurrent,
          targetPath: ownDashboard,
          reason: 'cross_role_access_denied',
          safeReturnTo: ownDashboard,
          matchedDashboardRole: ownRoleKey,
        };
      }
      return {
        kind: 'render_dashboard',
        currentPath: fullCurrent,
        targetPath: pathname,
        reason: 'role_dashboard_authorized',
        safeReturnTo: null,
        matchedDashboardRole: ownRoleKey,
      };
    }

    // 5. Admin routes restricted strictly to admin / super-admin roles
    if (pathname.startsWith('/admin')) {
      if (!ADMIN_ALLOWED_SLUGS.has(ownSlug)) {
        if (crossRolePolicy === 'redirect_own') {
          return {
            kind: 'redirect',
            currentPath: fullCurrent,
            targetPath: ownDashboard,
            reason: 'non_admin_redirect_to_own_dashboard',
            safeReturnTo: ownDashboard,
            matchedDashboardRole: ownRoleKey,
          };
        }
        return {
          kind: 'forbidden_403',
          currentPath: fullCurrent,
          targetPath: ownDashboard,
          reason: 'admin_route_forbidden',
          safeReturnTo: ownDashboard,
          matchedDashboardRole: ownRoleKey,
        };
      }
      return {
        kind: 'render_dashboard',
        currentPath: fullCurrent,
        targetPath: pathname,
        reason: 'admin_route_authorized',
        safeReturnTo: null,
        matchedDashboardRole: ownRoleKey,
      };
    }

    if (isPublicRoutePath(pathname)) {
      return {
        kind: 'render_public',
        currentPath: fullCurrent,
        targetPath: pathname,
        reason: 'authenticated_public_route',
        safeReturnTo: null,
        matchedDashboardRole: ownRoleKey,
      };
    }

    return {
      kind: 'not_found_404',
      currentPath: fullCurrent,
      targetPath: pathname,
      reason: 'unknown_route',
      safeReturnTo: ownDashboard,
      matchedDashboardRole: ownRoleKey,
    };
  }

  // Unauthenticated / Guest or expired session
  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/') || pathname.startsWith('/admin')) {
    const returnCandidate = sanitizeReturnTo(fullCurrent);
    const loginTarget = returnCandidate
      ? `/login?return_to=${encodeURIComponent(returnCandidate)}`
      : '/login';
    return {
      kind: 'redirect',
      currentPath: fullCurrent,
      targetPath: loginTarget,
      reason: 'guest_protected_route_to_login',
      safeReturnTo: returnCandidate,
      matchedDashboardRole: null,
    };
  }

  if (isAuthEntryPath(pathname)) {
    return {
      kind: 'render_auth',
      currentPath: fullCurrent,
      targetPath: pathname,
      reason: 'guest_auth_route',
      safeReturnTo,
      matchedDashboardRole: null,
    };
  }

  if (isPublicRoutePath(pathname)) {
    return {
      kind: 'render_public',
      currentPath: fullCurrent,
      targetPath: pathname,
      reason: 'guest_default_public_route',
      safeReturnTo: null,
      matchedDashboardRole: null,
    };
  }

  return {
    kind: 'not_found_404',
    currentPath: fullCurrent,
    targetPath: pathname,
    reason: 'unknown_route',
    safeReturnTo: '/',
    matchedDashboardRole: null,
  };
}
