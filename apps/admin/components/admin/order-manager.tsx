"use client";

import { useEffect, useRef, useState } from "react";
import { useStore } from "@dreamkit/shared/components/store/store-context";
import { COLOR_META, formatPrice } from "@dreamkit/shared/lib/products";
import { LoadingOverlay, Spinner } from "@dreamkit/shared/components/ui/spinner";
import { fetchOrdersApi } from "@dreamkit/shared/lib/orders-api";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUSES,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PRODUCT_DESIGN_MODE_LABELS,
} from "@dreamkit/shared/lib/orders";
import type { ColorKey, Order, OrderStatus } from "@dreamkit/shared/lib/types";
import {
  EMPTY_ORDER_FILTERS,
  hasActiveFilters,
  ORDERS_PAGE_SIZE,
  pageNumbers,
  toListOrdersQuery,
  type OrderFilters,
} from "@/lib/order-filters";
import { OrderCreateForm } from "./order-create-form";

/** Statuses where a shipping/tracking code is captured before the change is applied. */
const STATUSES_REQUIRING_TRACKING: readonly OrderStatus[] = ["shipping", "delivered"];

/** Badge colour per order status, light tints that read on the cream cards. */
const STATUS_BADGE_CLASS: Readonly<Record<OrderStatus, string>> = {
  pending: "bg-amber-100 text-amber-800",
  confirmed: "bg-sky-100 text-sky-800",
  in_production: "bg-violet-100 text-violet-800",
  printing: "bg-indigo-100 text-indigo-800",
  shipping: "bg-blue-100 text-blue-800",
  delivered: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-stone-200 text-stone-700",
};

const SECTION_TITLE_CLASS = "text-xs font-medium uppercase tracking-label text-muted";

/** Wait this long after the last keystroke before searching. */
const SEARCH_DEBOUNCE_MS = 300;

interface OrdersPage {
  readonly orders: readonly Order[];
  readonly total: number;
  readonly pageCount: number;
}

export function OrderManager() {
  const { deleteOrder, ordersVersion } = useStore();
  const [isCreating, setIsCreating] = useState(false);
  const [filters, setFilters] = useState<OrderFilters>(EMPTY_ORDER_FILTERS);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<OrdersPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const listTopRef = useRef<HTMLDivElement>(null);

  // Search text reaches the filters (and the API) once typing pauses.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((previous) => (previous.query === query ? previous : { ...previous, query }));
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    void fetchOrdersApi(toListOrdersQuery(filters, page)).then((response) => {
      if (cancelled) return;
      if (response.ok) {
        // A delete can empty the last page: step back to the new last one.
        if (response.orders.length === 0 && page > 1 && response.meta.totalPages > 0) {
          setPage(response.meta.totalPages);
          return;
        }
        setResult({ orders: response.orders, total: response.meta.total, pageCount: response.meta.totalPages });
        setError(null);
      } else {
        setError(response.message);
      }
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [filters, page, ordersVersion]);

  const isFiltered = hasActiveFilters({ ...filters, query });
  const total = result?.total ?? 0;
  const pageCount = result?.pageCount ?? 0;
  const start = total === 0 ? 0 : (page - 1) * ORDERS_PAGE_SIZE + 1;
  const end = total === 0 ? 0 : start + (result?.orders.length ?? 0) - 1;

  function updateFilter<K extends keyof OrderFilters>(key: K, value: OrderFilters[K]) {
    setFilters((previous) => ({ ...previous, [key]: value }));
    setPage(1);
  }

  function resetFilters() {
    setQuery("");
    setFilters(EMPTY_ORDER_FILTERS);
    setPage(1);
  }

  function goToPage(next: number) {
    setPage(next);
    listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleDelete(id: string) {
    if (window.confirm("Xoá đơn hàng này?")) {
      void deleteOrder(id);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-foreground">Đơn hàng</h1>
          <p className="mt-2 text-sm text-muted">
            Theo dõi và cập nhật trạng thái các đơn đặt hàng từ cửa hàng.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsCreating(true)}
          className="rounded-card border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:cursor-pointer hover:bg-surface-strong"
        >
          + Tạo đơn hàng
        </button>
      </div>

      {isCreating ? (
        <OrderCreateForm onClose={() => setIsCreating(false)} onCreated={() => setIsCreating(false)} />
      ) : null}

      <section
        aria-label="Bộ lọc đơn hàng"
        className="grid scroll-mt-24 grid-cols-2 gap-3 rounded-card border border-border bg-surface p-4 lg:grid-cols-4"
        ref={listTopRef}
      >
        <label className="col-span-2 flex flex-col gap-1.5">
          <span className={FILTER_LABEL_CLASS}>Tìm kiếm</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Mã đơn, tên, số điện thoại, email"
            className={FILTER_INPUT_CLASS}
          />
        </label>
        <FilterSelect
          label="Trạng thái"
          value={filters.status}
          onChange={(value) => updateFilter("status", value as OrderFilters["status"])}
          options={ORDER_STATUSES.map((status) => [status, ORDER_STATUS_LABELS[status]])}
        />
        <FilterSelect
          label="Thanh toán"
          value={filters.paid}
          onChange={(value) => updateFilter("paid", value as OrderFilters["paid"])}
          options={[
            ["unpaid", "Chưa thanh toán"],
            ["paid", "Đã thanh toán"],
          ]}
        />
        <FilterSelect
          label="Hình thức"
          value={filters.paymentMethod}
          onChange={(value) => updateFilter("paymentMethod", value as OrderFilters["paymentMethod"])}
          options={Object.entries(PAYMENT_METHOD_LABELS)}
        />
        <FilterSelect
          label="Quy mô"
          value={filters.orderType}
          onChange={(value) => updateFilter("orderType", value as OrderFilters["orderType"])}
          options={Object.entries(ORDER_TYPE_LABELS)}
        />
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className={FILTER_LABEL_CLASS}>Từ ngày</span>
          <input
            type="date"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(event) => updateFilter("from", event.target.value)}
            className={FILTER_INPUT_CLASS}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className={FILTER_LABEL_CLASS}>Đến ngày</span>
          <input
            type="date"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(event) => updateFilter("to", event.target.value)}
            className={FILTER_INPUT_CLASS}
          />
        </label>
      </section>

      <div className="-mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <p aria-live="polite">
          {result === null
            ? "Đang tải…"
            : total === 0
              ? "Không có đơn hàng"
              : `Hiển thị ${start}–${end} trong ${total} đơn hàng`}
        </p>
        {isFiltered ? (
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-medium uppercase tracking-label text-foreground underline-offset-4 hover:cursor-pointer hover:underline"
          >
            Xoá bộ lọc
          </button>
        ) : null}
      </div>

      {error ? (
        <div role="alert" className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      {result === null ? (
        <LoadingOverlay label="Đang tải danh sách đơn hàng…" />
      ) : total === 0 ? (
        <div className="rounded-card border border-dashed border-border py-16 text-center">
          {isFiltered ? (
            <>
              <p className="font-display text-2xl text-foreground">Không tìm thấy đơn hàng</p>
              <p className="mt-2 text-sm text-muted">Thử đổi hoặc xoá bộ lọc.</p>
            </>
          ) : (
            <>
              <p className="font-display text-2xl text-foreground">Chưa có đơn hàng</p>
              <p className="mt-2 text-sm text-muted">Đơn hàng sẽ xuất hiện khi khách thanh toán từ giỏ hàng.</p>
            </>
          )}
        </div>
      ) : (
        <div className={`flex flex-col gap-6 transition-opacity ${isLoading ? "opacity-60" : ""}`} aria-busy={isLoading}>
          {result.orders.map((order) => (
            <OrderRow key={order.id} order={order} onDelete={handleDelete} />
          ))}
        </div>
      )}

      {pageCount > 1 ? <Pagination page={page} pageCount={pageCount} onChange={goToPage} /> : null}
    </div>
  );
}

const FILTER_LABEL_CLASS = "text-xs font-medium uppercase tracking-label text-muted";
const FILTER_INPUT_CLASS =
  "h-10 w-full min-w-0 rounded-card border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-foreground";

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly options: readonly (readonly [string, string])[];
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className={FILTER_LABEL_CLASS}>{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={FILTER_INPUT_CLASS}
      >
        <option value="all">Tất cả</option>
        {options.map(([optionValue, optionLabel]) => (
          <option key={optionValue} value={optionValue}>
            {optionLabel}
          </option>
        ))}
      </select>
    </label>
  );
}

function Pagination({
  page,
  pageCount,
  onChange,
}: {
  readonly page: number;
  readonly pageCount: number;
  readonly onChange: (page: number) => void;
}) {
  const buttonClass =
    "grid h-9 min-w-9 place-items-center rounded-card border px-3 text-sm tabular-nums transition-colors hover:cursor-pointer disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-center gap-1.5">
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        className={`${buttonClass} border-border text-foreground hover:bg-surface-strong`}
      >
        ‹ Trước
      </button>
      {pageNumbers(page, pageCount).map((number, index) =>
        number === null ? (
          <span key={`gap-${index}`} className="px-1 text-muted" aria-hidden="true">
            …
          </span>
        ) : (
          <button
            key={number}
            type="button"
            onClick={() => onChange(number)}
            aria-current={number === page ? "page" : undefined}
            aria-label={`Trang ${number}`}
            className={`${buttonClass} ${
              number === page
                ? "border-foreground bg-foreground text-background"
                : "border-border text-foreground hover:bg-surface-strong"
            }`}
          >
            {number}
          </button>
        ),
      )}
      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= pageCount}
        className={`${buttonClass} border-border text-foreground hover:bg-surface-strong`}
      >
        Sau ›
      </button>
    </nav>
  );
}

interface OrderRowProps {
  readonly order: Order;
  readonly onDelete: (id: string) => void;
}

function OrderRow({ order, onDelete }: OrderRowProps) {
  const { updateOrderStatus, setOrderPaid } = useStore();
  const [isMarkingPaid, setIsMarkingPaid] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<OrderStatus | null>(null);
  const [trackingInput, setTrackingInput] = useState("");

  const hasPreOrderLine = order.lines.some((line) => line.isPreOrder);

  function handleStatusChange(status: OrderStatus) {
    if (STATUSES_REQUIRING_TRACKING.includes(status) && !order.trackingNumber) {
      setPendingStatus(status);
      setTrackingInput("");
      return;
    }
    void updateOrderStatus(order.id, status);
  }

  async function togglePaid() {
    const next = !order.isPaid;
    const message = next
      ? `Xác nhận đã nhận ${formatPrice(order.total)} cho đơn ${order.hash}?`
      : `Đánh dấu đơn ${order.hash} là chưa thanh toán?`;
    if (!window.confirm(message)) {
      return;
    }
    setIsMarkingPaid(true);
    await setOrderPaid(order.id, next);
    setIsMarkingPaid(false);
  }

  function confirmTracking() {
    if (!pendingStatus || !trackingInput.trim()) {
      return;
    }
    void updateOrderStatus(order.id, pendingStatus, trackingInput.trim());
    setPendingStatus(null);
  }

  function cancelTracking() {
    setPendingStatus(null);
    setTrackingInput("");
  }

  return (
    <article className="rounded-card border border-border bg-surface p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-label text-muted">
            {new Date(order.createdAt).toLocaleString("vi-VN")}
          </p>
          <h2 className="mt-1 font-display text-2xl text-foreground">{order.hash}</h2>
          <p className="mt-2 flex flex-wrap items-center gap-2 whitespace-nowrap text-xs font-medium">
            <span className={`rounded-full px-2.5 py-0.5 ${STATUS_BADGE_CLASS[order.status]}`}>
              {ORDER_STATUS_LABELS[order.status]}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 ${
                order.isPaid ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
              }`}
            >
              {order.isPaid ? "Đã thanh toán" : "Chưa thanh toán"}
            </span>
          </p>
          <p className="mt-2 text-xs text-muted">
            {[
              PAYMENT_METHOD_LABELS[order.paymentMethod],
              ORDER_TYPE_LABELS[order.orderType],
              PRODUCT_DESIGN_MODE_LABELS[order.productDesignMode],
              hasPreOrderLine ? "Có đặt trước" : null,
              order.trackingNumber ? `Vận đơn: ${order.trackingNumber}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {order.customDesignImages && order.customDesignImages.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {order.customDesignImages.map((image, index) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={`${image}-${index}`}
                  src={image}
                  alt="Ảnh thiết kế"
                  className="h-16 w-16 rounded-card border border-border object-cover"
                />
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex w-full flex-col items-stretch gap-3 sm:w-auto sm:items-end">
          <span className="font-display text-2xl text-foreground">
            {formatPrice(order.total)}
          </span>
          {order.discount > 0 || order.discountCode ? (
            <span className="text-xs text-muted">
              Tạm tính {formatPrice(order.subtotal)} · Giảm{" "}
              {formatPrice(order.discount)}
              {order.discountCode ? ` (${order.discountCode})` : ""}
            </span>
          ) : null}
          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap sm:justify-end">
            <select
              value={order.status}
              onChange={(event) => handleStatusChange(event.target.value as OrderStatus)}
              className="h-10 min-w-36 flex-1 rounded-card border border-border bg-background px-3 text-sm text-foreground sm:flex-none"
              aria-label={`Trạng thái đơn ${order.hash}`}
            >
              {ORDER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {ORDER_STATUS_LABELS[status]}
                </option>
              ))}
            </select>

            {order.isPaid ? (
              <button
                type="button"
                onClick={() => void togglePaid()}
                disabled={isMarkingPaid}
                className="shrink-0 text-xs text-muted underline-offset-4 hover:cursor-pointer hover:text-foreground hover:underline disabled:opacity-50"
              >
                Huỷ xác nhận thanh toán
              </button>
            ) : order.status !== "cancelled" ? (
              <button
                type="button"
                onClick={() => void togglePaid()}
                disabled={isMarkingPaid}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-card bg-forest px-4 text-xs font-medium uppercase tracking-[0.1em] text-accent-foreground transition-opacity hover:cursor-pointer hover:opacity-90 disabled:opacity-50"
              >
                {isMarkingPaid ? <Spinner className="size-3" /> : null}
                <span className="sm:hidden">Đã nhận tiền</span>
                <span className="hidden sm:inline">Xác nhận đã nhận tiền</span>
              </button>
            ) : null}
          </div>

          {pendingStatus ? (
            <div className="flex items-center gap-2">
              <input
                autoFocus
                value={trackingInput}
                onChange={(event) => setTrackingInput(event.target.value)}
                placeholder="Nhập mã vận đơn"
                className="h-10 w-40 rounded-card border border-border bg-background px-3 text-sm text-foreground"
              />
              <button
                type="button"
                onClick={confirmTracking}
                disabled={!trackingInput.trim()}
                className="rounded-card bg-foreground px-3 py-2 text-xs font-medium text-background hover:cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                Xác nhận
              </button>
              <button
                type="button"
                onClick={cancelTracking}
                className="text-xs text-muted underline-offset-4 hover:cursor-pointer hover:text-foreground hover:underline"
              >
                Huỷ
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-6 grid gap-4 border-t border-border pt-6 text-sm md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="rounded-card border border-border bg-background p-4">
          <h3 className={SECTION_TITLE_CLASS}>Thông tin in ấn</h3>
          <ul className="mt-3 flex flex-col divide-y divide-border">
            {order.lines.map((line, index) => (
              <li
                key={`${order.id}-${line.productId}-${index}`}
                className="flex items-start gap-4 py-3 first:pt-0 last:pb-0"
              >
                {line.productImage && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={line.productImage}
                    alt={line.productName}
                    className="h-16 w-16 shrink-0 rounded-card border border-border object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-foreground">
                      {line.productName}
                      {line.color ? (
                        <span className="ml-2 text-xs text-muted">
                          · {COLOR_META[line.color as ColorKey]?.label ?? line.color}
                        </span>
                      ) : null}
                      {line.isPreOrder ? (
                        <span className="ml-2 inline-block whitespace-nowrap rounded-full bg-accent px-1.5 py-0.5 text-[0.65rem] font-medium uppercase tracking-label text-accent-foreground">
                          Đặt trước
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-muted">{formatPrice(line.lineTotal)}</span>
                  </div>
                  <table className="mt-2 w-full text-left text-xs">
                    <thead className="text-muted">
                      <tr>
                        <th className="py-1 pr-3 font-medium">Tên in</th>
                        <th className="py-1 pr-3 font-medium">Số áo</th>
                        <th className="py-1 pr-3 font-medium">Size</th>
                        <th className="py-1 text-right font-medium">SL</th>
                      </tr>
                    </thead>
                    <tbody className="text-foreground">
                      {line.customizationDetails.map((detail, detailIndex) => (
                        <tr key={detailIndex} className="border-t border-border">
                          <td className="py-1 pr-3">{detail.name || "—"}</td>
                          <td className="py-1 pr-3">{detail.jerseyNumber || "—"}</td>
                          <td className="py-1 pr-3">{detail.size}</td>
                          <td className="py-1 text-right tabular-nums">{detail.quantity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-card border border-border bg-background p-4">
          <h3 className={SECTION_TITLE_CLASS}>Giao hàng</h3>
          <dl className="mt-3 flex flex-col gap-3">
            <div>
              <dt className="text-xs text-muted">Người nhận</dt>
              <dd className="mt-0.5 text-foreground">
                {order.name ?? "Khách"} · {order.phone ?? "—"}
              </dd>
              {order.email ? <dd className="text-xs text-muted">{order.email}</dd> : null}
            </div>
            <div>
              <dt className="text-xs text-muted">Địa chỉ</dt>
              <dd className="mt-0.5 text-foreground">{order.address || "—"}</dd>
            </div>
            {order.note ? (
              <div>
                <dt className="text-xs text-muted">Ghi chú</dt>
                <dd className="mt-0.5 whitespace-pre-line text-foreground">{order.note}</dd>
              </div>
            ) : null}
          </dl>
        </section>
      </div>

      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={() => onDelete(order.id)}
          className="text-xs font-medium uppercase tracking-label text-muted underline-offset-4 hover:cursor-pointer hover:text-foreground hover:underline"
        >
          Xoá đơn
        </button>
      </div>
    </article>
  );
}
