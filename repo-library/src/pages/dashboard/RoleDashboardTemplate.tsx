/**
 * Config-driven Role Dashboard Template (Arabic RTL).
 * Adapts automatically to any dynamic user_role + permissions (Law Firm, School, Restaurant, etc.).
 */
import React from 'react';

export interface RoleMetricWidget {
  id: string;
  labelAr: string;
  value: string;
  requiredPermission?: string;
}

export interface RoleQuickAction {
  id: string;
  labelAr: string;
  descriptionAr: string;
  requiredPermission?: string;
  onExecute?: () => void;
}

export interface RoleSectionConfig {
  id: string;
  titleAr: string;
  descriptionAr: string;
  requiredPermission?: string;
  rows: ReadonlyArray<{
    id: string;
    primaryAr: string;
    secondaryAr: string;
    statusAr: string;
  }>;
}

export interface RoleDashboardConfig {
  userRole: string;
  roleTitleAr: string;
  subtitleAr: string;
  grantedPermissions: ReadonlyArray<string>;
  metrics: ReadonlyArray<RoleMetricWidget>;
  quickActions: ReadonlyArray<RoleQuickAction>;
  sections: ReadonlyArray<RoleSectionConfig>;
}

export interface RoleDashboardTemplateProps {
  config: RoleDashboardConfig;
}

function hasPermission(granted: ReadonlyArray<string>, required?: string): boolean {
  if (!required) return true;
  if (granted.includes('*')) return true;
  return granted.includes(required);
}

export const RoleDashboardTemplate: React.FC<RoleDashboardTemplateProps> = ({ config }) => {
  const visibleMetrics = config.metrics.filter((m) =>
    hasPermission(config.grantedPermissions, m.requiredPermission)
  );
  const visibleActions = config.quickActions.filter((a) =>
    hasPermission(config.grantedPermissions, a.requiredPermission)
  );
  const visibleSections = config.sections.filter((s) =>
    hasPermission(config.grantedPermissions, s.requiredPermission)
  );

  return (
    <div dir="rtl" className="w-full space-y-6">
      <header className="flex flex-col justify-between gap-2 border-b border-[var(--color-border)] pb-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[var(--color-primary)]">
            الدور النشط: <span dir="ltr" className="font-mono">{config.userRole}</span>
          </p>
          <h1 className="text-2xl font-bold text-[var(--color-text)]">{config.roleTitleAr}</h1>
          <p className="text-sm text-[var(--color-text-muted)]">{config.subtitleAr}</p>
        </div>
        <p className="text-xs text-[var(--color-text-muted)]">
          الصلاحيات المفعّلة: <strong className="tabular-nums text-[var(--color-text)]">{config.grantedPermissions.length}</strong>
        </p>
      </header>

      {visibleMetrics.length > 0 && (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {visibleMetrics.map((metric) => (
            <article
              key={metric.id}
              className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
            >
              <p className="text-xs text-[var(--color-text-muted)]">{metric.labelAr}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--color-text)]">
                {metric.value}
              </p>
            </article>
          ))}
        </section>
      )}

      {visibleActions.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-[var(--color-text)]">إجراءات سريعة</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleActions.map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={action.onExecute}
                className="flex flex-col items-start gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-start transition hover:border-[var(--color-primary)]"
              >
                <span className="text-sm font-bold text-[var(--color-text)]">{action.labelAr}</span>
                <span className="text-xs text-[var(--color-text-muted)]">
                  {action.descriptionAr}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {visibleSections.length === 0 ? (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-text-muted)]">
          لا توجد أقسام مفعّلة لصلاحيات هذا الدور حاليًا. راجع مسؤول النظام لتحديث مصفوفة الصلاحيات.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {visibleSections.map((section) => (
            <section
              key={section.id}
              className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]"
            >
              <div className="border-b border-[var(--color-border)] p-4">
                <h2 className="text-base font-bold text-[var(--color-text)]">{section.titleAr}</h2>
                <p className="text-xs text-[var(--color-text-muted)]">{section.descriptionAr}</p>
              </div>
              <ul className="divide-y divide-[var(--color-border)]">
                {section.rows.map((row) => (
                  <li key={row.id} className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--color-text)]">
                        {row.primaryAr}
                      </p>
                      <p className="truncate text-xs text-[var(--color-text-muted)]">
                        {row.secondaryAr}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-[var(--color-primary)]">
                      {row.statusAr}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
