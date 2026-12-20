import type { HttpMethod, HttpRequest, HttpResponse, MiddlewareFn, RouteHandler } from '../types/api.types.js';
import type { PermissionKey } from '../types/user-rbac.types.js';
import { NotFoundError } from './errors.js';
import { runMiddlewareChain } from './middleware.js';

export interface RouteRegistration {
  readonly method: HttpMethod;
  readonly fullPath: string;
  readonly middlewares: ReadonlyArray<MiddlewareFn>;
  readonly handler: RouteHandler;
  readonly requiredPermission?: PermissionKey;
  readonly isPublic: boolean;
  readonly summaryEn: string;
}

interface CompiledRoute extends RouteRegistration {
  readonly regex: RegExp;
  readonly paramNames: ReadonlyArray<string>;
}

function compilePath(pathPattern: string): { regex: RegExp; paramNames: string[] } {
  const paramNames: string[] = [];
  const normalized = pathPattern.length > 1 ? pathPattern.replace(/\/+$/, '') : pathPattern;
  const escaped = normalized.split('/').map((seg) => {
    if (seg.startsWith(':')) {
      paramNames.push(seg.slice(1));
      return '([^/]+)';
    }
    return seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }).join('/');
  return { regex: new RegExp(`^${escaped}$`), paramNames };
}

export class AppRouter {
  private readonly prefix: string;
  private readonly routes: CompiledRoute[] = [];
  private readonly routerMiddlewares: MiddlewareFn[] = [];
  constructor(prefix = '') { this.prefix = prefix.replace(/\/+$/, ''); }
  public use(middleware: MiddlewareFn): this { this.routerMiddlewares.push(middleware); return this; }
  public register(options: { method: HttpMethod; path: string; handler: RouteHandler; middlewares?: ReadonlyArray<MiddlewareFn>; requiredPermission?: PermissionKey; isPublic?: boolean; summaryEn?: string }): this {
    const joinedPath = `${this.prefix}${options.path.startsWith('/') ? options.path : `/${options.path}`}`;
    const { regex, paramNames } = compilePath(joinedPath);
    this.routes.push({ method: options.method, fullPath: joinedPath, middlewares: [...this.routerMiddlewares, ...(options.middlewares ?? [])], handler: options.handler, requiredPermission: options.requiredPermission, isPublic: options.isPublic ?? false, summaryEn: options.summaryEn ?? `${options.method} ${joinedPath}`, regex, paramNames });
    return this;
  }
  public get(path: string, handler: RouteHandler, middlewares?: ReadonlyArray<MiddlewareFn>): this { return this.register({ method: 'GET', path, handler, middlewares }); }
  public post(path: string, handler: RouteHandler, middlewares?: ReadonlyArray<MiddlewareFn>): this { return this.register({ method: 'POST', path, handler, middlewares }); }
  public put(path: string, handler: RouteHandler, middlewares?: ReadonlyArray<MiddlewareFn>): this { return this.register({ method: 'PUT', path, handler, middlewares }); }
  public patch(path: string, handler: RouteHandler, middlewares?: ReadonlyArray<MiddlewareFn>): this { return this.register({ method: 'PATCH', path, handler, middlewares }); }
  public delete(path: string, handler: RouteHandler, middlewares?: ReadonlyArray<MiddlewareFn>): this { return this.register({ method: 'DELETE', path, handler, middlewares }); }
  public listRoutes(): ReadonlyArray<RouteRegistration> { return this.routes; }
  public async dispatch(req: HttpRequest, res: HttpResponse): Promise<void> {
    const normalized = req.path.length > 1 ? req.path.replace(/\/+$/, '') : req.path;
    for (const route of this.routes) {
      if (route.method !== req.method) continue;
      const result = route.regex.exec(normalized);
      if (!result) continue;
      const params: Record<string, string> = {};
      route.paramNames.forEach((name, i) => { params[name] = decodeURIComponent(result[i + 1]); });
      const requestWithParams: HttpRequest = { ...req, params };
      await runMiddlewareChain(route.middlewares, requestWithParams, res, async () => {
        await route.handler(requestWithParams, res);
      });
      return;
    }
    throw new NotFoundError(`Route ${req.method} ${req.path}`, 'المسار البرمجي المطلوب');
  }
}
