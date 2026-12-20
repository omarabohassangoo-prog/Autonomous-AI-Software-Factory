import type { ListQueryParams, PaginationMeta } from '../types/api.types.js';
import type { AuditedEntity, EntityId, Nullable } from '../types/common.types.js';
import type { AuthContext } from '../types/user-rbac.types.js';
import type { AuditLogger } from './audit.js';
import { NotFoundError } from './errors.js';
import { buildPaginationMeta, generateId, nowIso } from './helper.js';

export interface RepositoryAdapter<TEntity extends AuditedEntity> {
  findById(id: EntityId): Promise<Nullable<TEntity>>;
  list(query: ListQueryParams): Promise<{ items: ReadonlyArray<TEntity>; total: number }>;
  insert(entity: TEntity): Promise<TEntity>;
  update(entity: TEntity): Promise<TEntity>;
  softDelete(id: EntityId, deletedAt: string, updatedBy: Nullable<EntityId>): Promise<void>;
}

export interface ManagerContext {
  readonly actor: Nullable<AuthContext>;
  readonly requestId: string;
  readonly ipHash: Nullable<string>;
}

export interface PaginatedResult<TEntity> {
  readonly items: ReadonlyArray<TEntity>;
  readonly pagination: PaginationMeta;
}

export abstract class BaseManager<TEntity extends AuditedEntity, TCreateInput, TUpdateInput> {
  protected readonly repo: RepositoryAdapter<TEntity>;
  protected readonly audit: AuditLogger;
  protected readonly resourceType: string;
  protected readonly resourceLabelAr: string;

  constructor(options: { repo: RepositoryAdapter<TEntity>; audit: AuditLogger; resourceType: string; resourceLabelAr: string }) {
    this.repo = options.repo;
    this.audit = options.audit;
    this.resourceType = options.resourceType;
    this.resourceLabelAr = options.resourceLabelAr;
  }

  protected abstract buildNewEntity(id: EntityId, input: TCreateInput, ctx: ManagerContext, timestamp: string): TEntity;
  protected abstract applyUpdate(existing: TEntity, input: TUpdateInput, ctx: ManagerContext, timestamp: string): TEntity;

  public async getById(id: EntityId): Promise<TEntity> {
    const entity = await this.repo.findById(id);
    if (!entity || entity.deletedAt !== null) throw new NotFoundError(this.resourceType, this.resourceLabelAr);
    return entity;
  }

  public async list(query: ListQueryParams): Promise<PaginatedResult<TEntity>> {
    const { items, total } = await this.repo.list(query);
    return { items, pagination: buildPaginationMeta(query.page, query.perPage, total) };
  }

  public async create(input: TCreateInput, ctx: ManagerContext): Promise<TEntity> {
    const saved = await this.repo.insert(this.buildNewEntity(generateId(this.resourceType.slice(0, 3).toLowerCase()), input, ctx, nowIso()));
    await this.audit.log({ actorId: ctx.actor?.userId ?? null, actorRole: ctx.actor?.primaryRoleKey ?? null, action: `${this.resourceType.toUpperCase()}_CREATE`, resourceType: this.resourceType, resourceId: saved.id, outcome: 'SUCCESS', requestId: ctx.requestId, ipHash: ctx.ipHash, summaryAr: `تم إنشاء سجل جديد في ${this.resourceLabelAr}.` });
    return saved;
  }

  public async update(id: EntityId, input: TUpdateInput, ctx: ManagerContext): Promise<TEntity> {
    const existing = await this.getById(id);
    const saved = await this.repo.update(this.applyUpdate(existing, input, ctx, nowIso()));
    await this.audit.log({ actorId: ctx.actor?.userId ?? null, actorRole: ctx.actor?.primaryRoleKey ?? null, action: `${this.resourceType.toUpperCase()}_UPDATE`, resourceType: this.resourceType, resourceId: saved.id, outcome: 'SUCCESS', requestId: ctx.requestId, ipHash: ctx.ipHash, summaryAr: `تم تحديث بيانات سجل في ${this.resourceLabelAr}.` });
    return saved;
  }

  public async remove(id: EntityId, ctx: ManagerContext): Promise<void> {
    await this.getById(id);
    await this.repo.softDelete(id, nowIso(), ctx.actor?.userId ?? null);
    await this.audit.log({ actorId: ctx.actor?.userId ?? null, actorRole: ctx.actor?.primaryRoleKey ?? null, action: `${this.resourceType.toUpperCase()}_DELETE`, resourceType: this.resourceType, resourceId: id, outcome: 'SUCCESS', requestId: ctx.requestId, ipHash: ctx.ipHash, summaryAr: `تم حذف سجل (حذف آمن) من ${this.resourceLabelAr}.` });
  }
}
