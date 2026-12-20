/**
 * Admin Dashboard (Arabic RTL): KPI summary, user management, RBAC matrix editor, and audit logs.
 */
import React, { useState } from 'react';

export interface AdminKpi {
  id: string;
  labelAr: string;
  value: string;
  changeAr: string;
}

export interface AdminUserRow {
  id: string;
  fullName: string;
  email: string;
  roleId: string;
  roleLabelAr: string;
  status: 'active' | 'suspended' | 'pending';
  lastSeenAr: string;
}

export interface RbacRoleDefinition {
  roleId: string;
  roleLabelAr: string;
  permissions: Record<string, boolean>;
}

export interface RbacPermissionDefinition {
  key: string;
  labelAr: string;
}

export interface AuditLogRow {
  id: string;
  timestampAr: string;
  actorName: string;
  actionAr: string;
  targetAr: string;
  severity: 'info' | 'warning' | 'critical';
}

export interface AdminDashboardProps {
  kpis: ReadonlyArray<AdminKpi>;
  users: ReadonlyArray<AdminUserRow>;
  roles: ReadonlyArray<RbacRoleDefinition>;
  permissions: ReadonlyArray<RbacPermissionDefinition>;
  auditLogs: ReadonlyArray<AuditLogRow>;
  onToggleUserStatus?: (userId: string) => void;
  onTogglePermission?: (roleId: string, permissionKey: string, enabled: boolean) => void;
}

const USER_STATUS_LABEL: Record<AdminUserRow['status'], string> = {
  active: 'نشط',
  suspended: 'موقوف',
  pending: 'قيد التفعيل',
};

const SEVERITY_LABEL: Record<AuditLogRow['severity'], string> = {
  info: 'عادي',
  warning: 'تنبيه',
  critical: 'حرج',
};

type AdminTab = 'overview' | 'users' | 'rbac' | 'audit';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  kpis,
  users,
  roles,
  permissions,
  auditLogs,
  onToggleUserStatus,
  onTogglePermission,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [userFilter, setUserFilter] = useState<string>('');

  const filteredUsers = users.filter((u) => {
    const q = userFilter.trim().toLowerCase();
    if (!q) return true;
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.roleLabelAr.toLowerCase().includes(q)
    );
  });

  const tabs: ReadonlyArray<{ id: AdminTab; labelAr: string }> = [
    { id: 'overview', labelAr: 'نظرة عامة' },
    { id: 'users', labelAr: `إدارة المستخدمين (${users.length})` },
    { id: 'rbac', labelAr: 'مصفوفة الصلاحيات (RBAC)' },
    { id: 'audit', labelAr: 'سجلات التدقيق' },
  ];

  return (
    <div dir="rtl" className="w-full space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-[var(--color-text)]">لوحة تحكم الإدارة</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          إدارة المستخدمين، الصلاحيات، ومراقبة سجل العمليات والأمان.
        </p>
      </header>

      <nav className="flex flex-wrap gap-2 border-b border-[var(--color-border)] pb-3">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`shrink-0 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === tab.id
                ? 'bg-[var(--color-primary)] text-white'
                : 'border border-[var(--color-border)] text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]'
            }`}
          >
            {tab.labelAr}
          </button>
        ))}
      </nav>

      {activeTab === 'overview' && (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((kpi) => (
            <article
              key={kpi.id}
              className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
            >
              <p className="text-xs font-medium text-[var(--color-text-muted)]">{kpi.labelAr}</p>
              <p className="text-2xl font-bold tabular-nums text-[var(--color-text)]">{kpi.value}</p>
              <p className="text-xs text-[var(--color-primary)]">{kpi.changeAr}</p>
            </article>
          ))}
        </section>
      )}

      {activeTab === 'users' && (
        <section className="space-y-4">
          <input
            type="search"
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
            placeholder="بحث بالاسم أو البريد أو الدور..."
            className="w-full max-w-md rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />

          <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
            <table className="min-w-full divide-y divide-[var(--color-border)] text-sm">
              <thead className="bg-[var(--color-surface-alt)] text-xs text-[var(--color-text-muted)]">
                <tr>
                  <th className="px-4 py-3 text-start font-semibold">المستخدم</th>
                  <th className="px-4 py-3 text-start font-semibold">البريد الإلكتروني</th>
                  <th className="px-4 py-3 text-start font-semibold">الدور</th>
                  <th className="px-4 py-3 text-start font-semibold">الحالة</th>
                  <th className="px-4 py-3 text-start font-semibold">آخر نشاط</th>
                  <th className="px-4 py-3 text-end font-semibold">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {filteredUsers.map((user) => (
                  <tr key={user.id}>
                    <td className="px-4 py-3 font-semibold text-[var(--color-text)]">
                      {user.fullName}
                    </td>
                    <td dir="ltr" className="px-4 py-3 text-end text-[var(--color-text-muted)]">
                      {user.email}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-text)]">{user.roleLabelAr}</td>
                    <td className="px-4 py-3 text-[var(--color-text)]">
                      {USER_STATUS_LABEL[user.status]}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--color-text-muted)]">
                      {user.lastSeenAr}
                    </td>
                    <td className="px-4 py-3 text-end">
                      <button
                        type="button"
                        onClick={() => onToggleUserStatus?.(user.id)}
                        className="rounded-md border border-[var(--color-border)] px-3 py-1 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]"
                      >
                        {user.status === 'active' ? 'إيقاف' : 'تفعيل'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'rbac' && (
        <section className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          <table className="min-w-full divide-y divide-[var(--color-border)] text-sm">
            <thead className="bg-[var(--color-surface-alt)] text-xs text-[var(--color-text-muted)]">
              <tr>
                <th className="px-4 py-3 text-start font-semibold">الصلاحية</th>
                {roles.map((role) => (
                  <th key={role.roleId} className="px-4 py-3 text-center font-semibold">
                    {role.roleLabelAr}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {permissions.map((perm) => (
                <tr key={perm.key}>
                  <td className="px-4 py-3 font-medium text-[var(--color-text)]">
                    {perm.labelAr}
                  </td>
                  {roles.map((role) => {
                    const enabled = Boolean(role.permissions[perm.key]);
                    return (
                      <td key={role.roleId} className="px-4 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={enabled}
                          aria-label={`${perm.labelAr} - ${role.roleLabelAr}`}
                          onChange={(e) =>
                            onTogglePermission?.(role.roleId, perm.key, e.target.checked)
                          }
                          className="h-4 w-4 rounded border-[var(--color-border)]"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {activeTab === 'audit' && (
        <section className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          <table className="min-w-full divide-y divide-[var(--color-border)] text-sm">
            <thead className="bg-[var(--color-surface-alt)] text-xs text-[var(--color-text-muted)]">
              <tr>
                <th className="px-4 py-3 text-start font-semibold">الوقت</th>
                <th className="px-4 py-3 text-start font-semibold">المنفذ</th>
                <th className="px-4 py-3 text-start font-semibold">الإجراء</th>
                <th className="px-4 py-3 text-start font-semibold">العنصر</th>
                <th className="px-4 py-3 text-start font-semibold">الأهمية</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3 text-xs tabular-nums text-[var(--color-text-muted)]">
                    {log.timestampAr}
                  </td>
                  <td className="px-4 py-3 font-medium text-[var(--color-text)]">
                    {log.actorName}
                  </td>
                  <td className="px-4 py-3 text-[var(--color-text)]">{log.actionAr}</td>
                  <td className="px-4 py-3 text-[var(--color-text-muted)]">{log.targetAr}</td>
                  <td className="px-4 py-3 text-xs font-semibold text-[var(--color-primary)]">
                    {SEVERITY_LABEL[log.severity]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
};
