import type { HttpMethod, HttpRequest, HttpResponse, MiddlewareFn } from '../types/api.types.js';
import type { AppConfig } from './config.js';
import { buildApiMeta, generateId, nowIso, successEnvelope } from './helper.js';
import { InMemoryIdempotencyStore, correlationMiddleware, corsMiddleware, errorHandlerMiddleware, idempotencyMiddleware, runMiddlewareChain, securityHeadersMiddleware, type IdempotencyStore } from './middleware.js';
import { AppRouter } from './router.js';

export interface ApiKernel {
  readonly router: AppRouter;
  readonly basePath: string;
  handle(input: { method: HttpMethod; path: string; headers?: Record<string, string | undefined>; body?: unknown; query?: Record<string, string | string[] | undefined>; ip?: string }): Promise<HttpResponse>;
}

export function createApiKernel(options: { config: AppConfig; extraMiddlewares?: ReadonlyArray<MiddlewareFn>; idempotencyStore?: IdempotencyStore }): ApiKernel {
  const { config } = options;
  const router = new AppRouter(config.api.basePath);
  const store = options.idempotencyStore ?? new InMemoryIdempotencyStore();
  const globalMiddlewares: MiddlewareFn[] = [
    correlationMiddleware(config.api.version),
    securityHeadersMiddleware(),
    corsMiddleware(config.security.allowedOrigins),
    errorHandlerMiddleware(config.api.version),
    idempotencyMiddleware(store, config.api.idempotencyTtlSeconds),
    ...(options.extraMiddlewares ?? []),
  ];

  router.register({
    method: 'GET', path: '/health', isPublic: true, summaryEn: 'Health probe',
    handler: async (req, res) => {
      res.statusCode = 200;
      res.body = successEnvelope({ status: 'healthy', service: config.appName, environment: config.env, timestamp: nowIso() }, buildApiMeta({ requestId: req.requestId, correlationId: req.correlationId, apiVersion: config.api.version, locale: req.locale }));
    },
  });
  router.register({
    method: 'GET', path: '/meta', isPublic: true, summaryEn: 'API metadata',
    handler: async (req, res) => {
      res.statusCode = 200;
      res.body = successEnvelope({ apiVersion: config.api.version, basePath: config.api.basePath, defaultLocale: config.defaultLocale, supportedLocales: config.supportedLocales, envelopeContract: ['success', 'data', 'error', 'meta'], routesCount: router.listRoutes().length }, buildApiMeta({ requestId: req.requestId, correlationId: req.correlationId, apiVersion: config.api.version, locale: req.locale }));
    },
  });

  return {
    router,
    basePath: config.api.basePath,
    async handle(input): Promise<HttpResponse> {
      const req: HttpRequest = { method: input.method, path: input.path, headers: input.headers ?? {}, body: input.body, query: input.query ?? {}, params: {}, ip: input.ip ?? '127.0.0.1', requestId: generateId('req'), correlationId: generateId('cor'), locale: config.defaultLocale, startTimeMs: Date.now(), auth: null, idempotencyKey: null };
      const res: HttpResponse = { statusCode: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: null };
      await runMiddlewareChain(globalMiddlewares, req, res, async () => { await router.dispatch(req, res); });
      res.headers['X-Response-Time-Ms'] = String(Date.now() - req.startTimeMs);
      return res;
    },
  };
}
