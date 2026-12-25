"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/auth/auth-context";
import { LoadingOverlay, Spinner } from "@dreamkit/shared/components/ui/spinner";
import { useToast } from "@dreamkit/shared/components/ui/toast-context";
import { fetchContactsApi, updateContactStatusApi } from "@dreamkit/shared/lib/contacts-api";
import { cn } from "@dreamkit/shared/lib/cn";
import type { Contact } from "@dreamkit/shared/lib/types";
import { RefreshButton } from "./refresh-button";

export function ContactManager() {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [contacts, setContacts] = useState<readonly Contact[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const loadContacts = useCallback(async () => {
    if (!isAuthenticated) {
      return;
    }
    setIsLoading(true);
    const result = await fetchContactsApi();
    if (result.ok) {
      setContacts(result.contacts);
    } else {
      showToast(result.message, "error");
    }
    setIsLoading(false);
  }, [isAuthenticated, showToast]);

  useEffect(() => {
    void loadContacts();
  }, [loadContacts]);

  const sortedContacts = useMemo(
    () =>
      [...contacts].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    [contacts],
  );

  const unreadCount = useMemo(
    () => contacts.filter((contact) => contact.status === "unread").length,
    [contacts],
  );

  async function handleMarkAsRead(id: string) {
    if (!isAuthenticated) {
      return;
    }
    setPendingId(id);
    const result = await updateContactStatusApi(id, "read");
    if (result.ok) {
      setContacts((current) =>
        current.map((entry) => (entry.id === id ? result.contact : entry)),
      );
      showToast("Đã đánh dấu đã đọc.", "success");
    } else {
      showToast(result.message, "error");
    }
    setPendingId(null);
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-foreground">Liên hệ</h1>
          <p className="mt-2 text-sm text-muted">
            {unreadCount > 0
              ? `${unreadCount} tin nhắn chưa đọc.`
              : "Tất cả tin nhắn đã được đọc."}
          </p>
        </div>
        <RefreshButton
          label="Tải lại danh sách liên hệ"
          variant="outline"
          onClick={() => void loadContacts()}
        />
      </div>

      {isLoading ? (
        <LoadingOverlay label="Đang tải danh sách liên hệ…" />
      ) : sortedContacts.length === 0 ? (
        <div className="rounded-card border border-dashed border-border py-20 text-center">
          <p className="font-display text-2xl text-foreground">Chưa có liên hệ</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {sortedContacts.map((contact) => (
            <ContactCard
              key={contact.id}
              contact={contact}
              isPending={pendingId === contact.id}
              onMarkAsRead={() => void handleMarkAsRead(contact.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

const QUANTITY_PREFIX = /^Số lượng dự kiến:\s*(.+)$/;

/** "23:17:20 · 02/12/2026" */
function formatSentAt(value: string): string {
  const date = new Date(value);
  const time = date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  const day = date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
  return `${time} · ${day}`;
}

interface ContactCardProps {
  readonly contact: Contact;
  readonly isPending: boolean;
  readonly onMarkAsRead: () => void;
}

function ContactCard({ contact, isPending, onMarkAsRead }: ContactCardProps) {
  const isUnread = contact.status === "unread";
  const message = contact.message.trim();
  // The site's lead form sends "Số lượng dự kiến: <range>"; show the range as a tag.
  const quantity = message.includes("\n") ? null : QUANTITY_PREFIX.exec(message)?.[1];

  return (
    <article
      className={cn(
        "rounded-2xl border bg-white p-6 shadow-[0_8px_24px_-12px_rgba(19,38,29,0.18)] sm:p-7",
        isUnread ? "border-highlight/40" : "border-border",
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <h2 className="truncate text-2xl font-bold text-foreground">{contact.name}</h2>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide",
              isUnread ? "bg-emerald-50 text-forest" : "bg-surface text-muted",
            )}
          >
            <span aria-hidden className={cn("size-1.5 rounded-full", isUnread ? "bg-emerald-600" : "bg-muted")} />
            {isUnread ? "Chưa đọc" : "Đã đọc"}
          </span>
        </div>
        <time dateTime={contact.createdAt} className="inline-flex items-center gap-1.5 text-sm tabular-nums text-muted">
          <Icon path="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
          {formatSentAt(contact.createdAt)}
        </time>
      </header>

      <a
        href={`tel:${contact.phone}`}
        className="mt-4 inline-flex items-center gap-3 text-lg tabular-nums text-foreground hover:underline"
      >
        <Icon
          className="size-5 text-forest-soft"
          path="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"
        />
        {contact.phone}
      </a>

      <div className="mt-5 border-t border-border pt-5">
        {quantity ? (
          <p className="flex flex-wrap items-center gap-3 text-base text-muted">
            <Icon
              className="size-5"
              path="M21 8 12 3 3 8m18 0v8l-9 5m9-13-9 5m0 8-9-5V8m9 13v-8M3 8l9 5"
            />
            Số lượng dự kiến:
            <span className="rounded-full bg-forest/10 px-3 py-1 text-sm font-semibold text-foreground">
              {quantity}
            </span>
          </p>
        ) : (
          <p className="whitespace-pre-wrap text-sm text-foreground">{message}</p>
        )}
      </div>

      <footer className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-sm text-muted">
          <Icon className="size-4" path="M12 16v-4m0-4h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z" />
          Tin nhắn liên hệ
        </span>
        {isUnread ? (
          <button
            type="button"
            disabled={isPending}
            onClick={onMarkAsRead}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold uppercase tracking-wide text-accent-foreground transition-colors hover:cursor-pointer hover:bg-forest-soft disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? <Spinner className="size-4" /> : <Icon className="size-4" path="M20 6 9 17l-5-5" />}
            Đánh dấu đã đọc
          </button>
        ) : null}
      </footer>
    </article>
  );
}

function Icon({ path, className = "size-4" }: { readonly path: string; readonly className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={cn("shrink-0", className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}
