/**
 * Shared Internal Messaging Page (Arabic RTL) with thread selector and composer.
 */
import React, { useState } from 'react';

export interface MessageEntry {
  id: string;
  senderName: string;
  bodyAr: string;
  timestampAr: string;
  isOwn: boolean;
}

export interface ConversationThread {
  id: string;
  participantName: string;
  subjectAr: string;
  unreadCount: number;
  messages: ReadonlyArray<MessageEntry>;
}

export interface InternalMessagingPageProps {
  threads: ReadonlyArray<ConversationThread>;
  onSendMessage?: (threadId: string, body: string) => void;
}

export const InternalMessagingPage: React.FC<InternalMessagingPageProps> = ({
  threads,
  onSendMessage,
}) => {
  const [selectedId, setSelectedId] = useState<string>(threads[0]?.id ?? '');
  const [draft, setDraft] = useState<string>('');

  const activeThread = threads.find((t) => t.id === selectedId) ?? threads[0] ?? null;

  const handleSend = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (!activeThread || !draft.trim()) return;
    onSendMessage?.(activeThread.id, draft.trim());
    setDraft('');
  };

  return (
    <div dir="rtl" className="w-full space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-[var(--color-text)]">المراسلات الداخلية</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          تواصل مباشرة مع أعضاء الفريق وإدارة الدعم ضمن سياق كل مهمة.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <aside className="divide-y divide-[var(--color-border)] overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          {threads.map((thread) => (
            <button
              key={thread.id}
              type="button"
              onClick={() => setSelectedId(thread.id)}
              className={`flex w-full items-center justify-between gap-2 p-4 text-start transition ${
                activeThread?.id === thread.id
                  ? 'bg-[var(--color-surface-alt)]'
                  : 'hover:bg-[var(--color-surface-alt)]'
              }`}
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[var(--color-text)]">
                  {thread.participantName}
                </p>
                <p className="truncate text-xs text-[var(--color-text-muted)]">
                  {thread.subjectAr}
                </p>
              </div>
              {thread.unreadCount > 0 && (
                <span className="shrink-0 text-xs font-bold tabular-nums text-[var(--color-primary)]">
                  {thread.unreadCount}
                </span>
              )}
            </button>
          ))}
        </aside>

        <section className="flex min-h-[420px] flex-col overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] lg:col-span-2">
          {activeThread ? (
            <>
              <div className="border-b border-[var(--color-border)] p-4">
                <h2 className="text-sm font-bold text-[var(--color-text)]">
                  {activeThread.participantName}
                </h2>
                <p className="text-xs text-[var(--color-text-muted)]">{activeThread.subjectAr}</p>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {activeThread.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`max-w-[80%] rounded-xl border border-[var(--color-border)] p-3 text-sm ${
                      msg.isOwn
                        ? 'ms-auto bg-[var(--color-primary)] text-white'
                        : 'me-auto bg-[var(--color-surface-alt)] text-[var(--color-text)]'
                    }`}
                  >
                    <p className="text-xs opacity-80">
                      {msg.senderName} · {msg.timestampAr}
                    </p>
                    <p className="mt-1 leading-relaxed">{msg.bodyAr}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSend} className="flex gap-2 border-t border-[var(--color-border)] p-3">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="اكتب رسالتك هنا..."
                  className="flex-1 rounded-lg border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-lg bg-[var(--color-primary)] px-5 py-2 text-sm font-semibold text-white hover:opacity-90"
                >
                  إرسال
                </button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-8 text-sm text-[var(--color-text-muted)]">
              اختر محادثة لعرض الرسائل.
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
