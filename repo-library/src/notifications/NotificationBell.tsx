/**
 * In-App Notification Bell Dropdown (Arabic RTL).
 * Supports unread badge, polling hook, mark-as-read, mark-all-read, and archive.
 */
import React, { useEffect, useState } from 'react';
import type { EntityId } from '../types/common.types.js';
import type { InternalNotificationRecord } from './notification.types.js';

export interface NotificationBellProps {
  readonly notifications: ReadonlyArray<InternalNotificationRecord>;
  readonly unreadCount: number;
  readonly onMarkAsRead: (id: EntityId) => void;
  readonly onMarkAllAsRead: () => void;
  readonly onArchive: (id: EntityId) => void;
  readonly onRefresh?: () => Promise<void> | void;
  readonly pollingIntervalMs?: number;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({
  notifications,
  unreadCount,
  onMarkAsRead,
  onMarkAllAsRead,
  onArchive,
  onRefresh,
  pollingIntervalMs = 0,
}) => {
  const [open, setOpen] = useState(false);
  const [showUnreadOnly, setShowUnreadOnly] = useState(false);

  useEffect(() => {
    if (!onRefresh || pollingIntervalMs <= 0) return;
    const id = window.setInterval(() => {
      void onRefresh();
    }, pollingIntervalMs);
    return () => window.clearInterval(id);
  }, [onRefresh, pollingIntervalMs]);

  const visible = notifications.filter((n) => (showUnreadOnly ? !n.readAt : true));

  return (
    <div dir="rtl" className="relative inline-block">
      <button
        type="button"
        aria-label="الإشعارات"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="relative inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]"
      >
        <span>الإشعارات</span>
        {unreadCount > 0 && (
          <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-[var(--color-primary)] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute end-0 z-40 mt-2 w-80 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xl sm:w-96">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] px-4 py-3">
            <h3 className="text-sm font-bold text-[var(--color-text)]">مركز التنبيهات</h3>
            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => setShowUnreadOnly((prev) => !prev)}
                className="font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                {showUnreadOnly ? 'عرض الكل' : 'غير المقروء فقط'}
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllAsRead}
                  className="font-semibold text-[var(--color-primary)] hover:underline"
                >
                  قراءة الكل
                </button>
              )}
            </div>
          </div>

          <ul className="max-h-96 divide-y divide-[var(--color-border)] overflow-y-auto">
            {visible.length === 0 ? (
              <li className="p-6 text-center text-xs text-[var(--color-text-muted)]">
                لا توجد إشعارات حاليًا.
              </li>
            ) : (
              visible.map((item) => (
                <li
                  key={item.id}
                  className={`space-y-1.5 p-3.5 text-xs ${
                    item.readAt ? '' : 'bg-[var(--color-surface-alt)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-[var(--color-text)]">{item.titleAr}</p>
                    <span className="shrink-0 text-[10px] tabular-nums text-[var(--color-text-muted)]">
                      {item.createdAt.slice(11, 16)}
                    </span>
                  </div>
                  <p className="leading-relaxed text-[var(--color-text-muted)]">{item.bodyAr}</p>
                  <div className="flex items-center justify-end gap-3 pt-1 text-[11px]">
                    {!item.readAt && (
                      <button
                        type="button"
                        onClick={() => onMarkAsRead(item.id)}
                        className="font-semibold text-[var(--color-primary)] hover:underline"
                      >
                        تحديد كمقروء
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onArchive(item.id)}
                      className="text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                    >
                      أرشفة
                    </button>
                  </div>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
};
