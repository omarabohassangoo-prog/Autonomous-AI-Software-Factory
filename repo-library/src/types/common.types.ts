export type EntityId = string;
export type IsoDateString = string;

export type LocaleCode = 'ar' | 'en';
export type TextDirection = 'rtl' | 'ltr';

export type ThemeVariant =
  | 'Light'
  | 'Dark'
  | 'BlueTheme'
  | 'HighContrast'
  | 'Glassmorphism';

export type BreakpointTarget = 'PHONE_320' | 'TABLET_768' | 'DESKTOP_1280';
export type EnvironmentMode = 'development' | 'staging' | 'production' | 'test';
export type Nullable<T> = T | null;
export type Optional<T> = T | undefined;

export type DeepReadonly<T> = {
  readonly [K in keyof T]: T[K] extends (...args: never[]) => unknown
    ? T[K]
    : T[K] extends ReadonlyArray<infer U>
      ? ReadonlyArray<DeepReadonly<U>>
      : T[K] extends object
        ? DeepReadonly<T[K]>
        : T[K];
};

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonArray;
export interface JsonObject {
  [key: string]: JsonValue;
}
export type JsonArray = JsonValue[];

export type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

export interface LocalizedText {
  readonly ar: string;
  readonly en: string;
}

export interface Timestamps {
  readonly createdAt: IsoDateString;
  readonly updatedAt: IsoDateString;
}

export interface SoftDeletable {
  readonly deletedAt: Nullable<IsoDateString>;
}

export interface AuditedEntity extends Timestamps, SoftDeletable {
  readonly id: EntityId;
  readonly createdBy: Nullable<EntityId>;
  readonly updatedBy: Nullable<EntityId>;
  readonly version: number;
}
