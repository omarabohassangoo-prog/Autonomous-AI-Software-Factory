/**
 * Shared Notifications Center Page (Arabic RTL).
 */
import React, { useState } from 'react';

export interface NotificationItem {
  id: string;
  titleAr: string;
  messageAr: string;
  timestampAr: string;
  categoryAr: string;
  read: boolean;
}

export interface NotificationsCenterPageProps {
  notifications: ReadonlyArray<NotificationItem>;
  onMarkAsRead?: (id: string) => void;
  onMarkAllAsRead?: () => void;
}

export const NotificationsCenterPage: React.FC<NotificationsCenterPageProps> = ({
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
}) => {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const visible = notifications.filter((item) => (filter === 'unread' ? !item.read : true));
  const unreadCount = notifications.filter((item) => !item.read).length;

  return (
    <div dir="rtl" className="mx-auto w-full max-w-4xl space-y-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text)]">مركز الإشعارات</h1>
          <p className="text-sm text-[var(--color-text-muted)]">
            لديك <strong className="tabular-nums text-[var(--color-text)]">{unreadCount}</strong> إشعارات غير مقروءة.
          </p>
        </div>
        <button
          type="button"
          onClick={onMarkAllAsRead}
          disabled={unreadCount === 0}
          className="shrink-0 rounded-lg border border-[var(--color-border)] px-4 py-2 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)] disabled:opacity-40"
        >
          تحديد الكل كمقروء
        </button>
      </header>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
            filter === 'all'
              ? 'bg-[var(--color-primary)] text-white'
              : 'border border-[var(--color-border)] text-[var(--color-text)]'
          }`}
        >
          الكل ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('unread')}
          className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
            filter === 'unread'
              ? 'bg-[var(--color-primary)] text-white'
              : 'border border-[var(--color-border)] text-[var(--color-text)]'
          }`}
        >
          غير مقروء ({unreadCount})
        </button>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-text-muted)]">
          لا توجد إشعارات ضمن هذا التصنيف.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          {visible.map((item) => (
            <li
              key={item.id}
              className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-start ${
                item.read ? '' : 'bg-[var(--color-surface-alt)]'
              }`}
            >
              <div className="space-y-1">
                <p className="text-xs text-[var(--color-primary)]">
                  {item.categoryAr} · {item.timestampAr}
                </p>
                <p className="text-sm font-bold text-[var(--color-text)]">{item.titleAr}</p>
                <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
                  {item.messageAr}
                </p>
              </div>
              {!item.read && (
                <button
                  type="button"
                  onClick={() => onMarkAsRead?.(item.id)}
                  className="shrink-0 rounded-md border border-[var(--color-border)] px-3 py-1 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface)]"
                >
                  تمت القراءة
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
