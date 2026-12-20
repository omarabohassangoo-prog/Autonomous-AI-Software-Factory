/**
 * Client Dashboard (Arabic RTL): Orders/Requests, Invoices, and Support Tickets.
 */
import React, { useState } from 'react';

export interface ClientOrderRow {
  id: string;
  reference: string;
  titleAr: string;
  status: 'processing' | 'completed' | 'cancelled';
  totalLabelAr: string;
  dateAr: string;
}

export interface ClientInvoiceRow {
  id: string;
  invoiceNumber: string;
  amountLabelAr: string;
  status: 'paid' | 'unpaid' | 'overdue';
  dueDateAr: string;
}

export interface ClientTicketRow {
  id: string;
  ticketNumber: string;
  subjectAr: string;
  status: 'open' | 'answered' | 'closed';
  updatedAtAr: string;
}

export interface ClientDashboardProps {
  clientNameAr: string;
  orders: ReadonlyArray<ClientOrderRow>;
  invoices: ReadonlyArray<ClientInvoiceRow>;
  tickets: ReadonlyArray<ClientTicketRow>;
  onCreateTicket?: () => void;
  onDownloadInvoice?: (invoiceId: string) => void;
}

const ORDER_STATUS_AR: Record<ClientOrderRow['status'], string> = {
  processing: 'قيد التنفيذ',
  completed: 'مكتمل',
  cancelled: 'ملغي',
};

const INVOICE_STATUS_AR: Record<ClientInvoiceRow['status'], string> = {
  paid: 'مدفوعة',
  unpaid: 'غير مدفوعة',
  overdue: 'متأخرة',
};

const TICKET_STATUS_AR: Record<ClientTicketRow['status'], string> = {
  open: 'مفتوحة',
  answered: 'تم الرد',
  closed: 'مغلقة',
};

type ClientTab = 'orders' | 'invoices' | 'tickets';

export const ClientDashboard: React.FC<ClientDashboardProps> = ({
  clientNameAr,
  orders,
  invoices,
  tickets,
  onCreateTicket,
  onDownloadInvoice,
}) => {
  const [activeTab, setActiveTab] = useState<ClientTab>('orders');

  return (
    <div dir="rtl" className="w-full space-y-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[var(--color-text)]">مرحبًا، {clientNameAr}</h1>
          <p className="text-sm text-[var(--color-text-muted)]">
            تابع طلباتك وفواتيرك وتذاكر الدعم الفني من مكان واحد.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateTicket}
          className="shrink-0 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
        >
          فتح تذكرة دعم جديدة
        </button>
      </header>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-xs text-[var(--color-text-muted)]">إجمالي الطلبات</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--color-text)]">
            {orders.length}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-xs text-[var(--color-text-muted)]">الفواتير غير المدفوعة</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--color-text)]">
            {invoices.filter((i) => i.status !== 'paid').length}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-xs text-[var(--color-text-muted)]">التذاكر المفتوحة</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--color-text)]">
            {tickets.filter((t) => t.status !== 'closed').length}
          </p>
        </div>
      </section>

      <nav className="flex flex-wrap gap-2 border-b border-[var(--color-border)] pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${
            activeTab === 'orders'
              ? 'bg-[var(--color-primary)] text-white'
              : 'border border-[var(--color-border)] text-[var(--color-text)]'
          }`}
        >
          الطلبات ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('invoices')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${
            activeTab === 'invoices'
              ? 'bg-[var(--color-primary)] text-white'
              : 'border border-[var(--color-border)] text-[var(--color-text)]'
          }`}
        >
          الفواتير ({invoices.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('tickets')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${
            activeTab === 'tickets'
              ? 'bg-[var(--color-primary)] text-white'
              : 'border border-[var(--color-border)] text-[var(--color-text)]'
          }`}
        >
          تذاكر الدعم ({tickets.length})
        </button>
      </nav>

      {activeTab === 'orders' && (
        <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          <table className="min-w-full divide-y divide-[var(--color-border)] text-sm">
            <thead className="bg-[var(--color-surface-alt)] text-xs text-[var(--color-text-muted)]">
              <tr>
                <th className="px-4 py-3 text-start font-semibold">المرجع</th>
                <th className="px-4 py-3 text-start font-semibold">الوصف</th>
                <th className="px-4 py-3 text-start font-semibold">التاريخ</th>
                <th className="px-4 py-3 text-start font-semibold">الإجمالي</th>
                <th className="px-4 py-3 text-start font-semibold">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {orders.map((order) => (
                <tr key={order.id}>
                  <td dir="ltr" className="px-4 py-3 text-end font-mono text-xs text-[var(--color-text-muted)]">
                    {order.reference}
                  </td>
                  <td className="px-4 py-3 font-medium text-[var(--color-text)]">{order.titleAr}</td>
                  <td className="px-4 py-3 text-xs tabular-nums text-[var(--color-text-muted)]">{order.dateAr}</td>
                  <td className="px-4 py-3 font-semibold tabular-nums text-[var(--color-text)]">{order.totalLabelAr}</td>
                  <td className="px-4 py-3 text-xs font-semibold text-[var(--color-primary)]">{ORDER_STATUS_AR[order.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'invoices' && (
        <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          <table className="min-w-full divide-y divide-[var(--color-border)] text-sm">
            <thead className="bg-[var(--color-surface-alt)] text-xs text-[var(--color-text-muted)]">
              <tr>
                <th className="px-4 py-3 text-start font-semibold">رقم الفاتورة</th>
                <th className="px-4 py-3 text-start font-semibold">المبلغ</th>
                <th className="px-4 py-3 text-start font-semibold">تاريخ الاستحقاق</th>
                <th className="px-4 py-3 text-start font-semibold">الحالة</th>
                <th className="px-4 py-3 text-end font-semibold">تنزيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {invoices.map((invoice) => (
                <tr key={invoice.id}>
                  <td dir="ltr" className="px-4 py-3 text-end font-mono text-xs text-[var(--color-text-muted)]">
                    {invoice.invoiceNumber}
                  </td>
                  <td className="px-4 py-3 font-semibold tabular-nums text-[var(--color-text)]">
                    {invoice.amountLabelAr}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-[var(--color-text-muted)]">
                    {invoice.dueDateAr}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-[var(--color-primary)]">
                    {INVOICE_STATUS_AR[invoice.status]}
                  </td>
                  <td className="px-4 py-3 text-end">
                    <button
                      type="button"
                      onClick={() => onDownloadInvoice?.(invoice.id)}
                      className="rounded-md border border-[var(--color-border)] px-3 py-1 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]"
                    >
                      PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'tickets' && (
        <div className="divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          {tickets.map((ticket) => (
            <div key={ticket.id} className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <p className="font-semibold text-[var(--color-text)]">{ticket.subjectAr}</p>
                <p className="text-xs text-[var(--color-text-muted)]">
                  تذكرة <span dir="ltr" className="font-mono">{ticket.ticketNumber}</span> · آخر تحديث: {ticket.updatedAtAr}
                </p>
              </div>
              <span className="text-xs font-semibold text-[var(--color-primary)]">
                {TICKET_STATUS_AR[ticket.status]}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
