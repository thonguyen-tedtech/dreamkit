"use client";

import { useMemo, useState } from "react";
import { useStore } from "@dreamkit/shared/components/store/store-context";
import { formatPrice } from "@dreamkit/shared/lib/products";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUSES,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PRODUCT_DESIGN_MODE_LABELS,
} from "@dreamkit/shared/lib/orders";
import type { Order, OrderStatus } from "@dreamkit/shared/lib/types";
import { OrderCreateForm } from "./order-create-form";

/** Statuses where a shipping/tracking code is captured before the change is applied. */
const STATUSES_REQUIRING_TRACKING: readonly OrderStatus[] = ["shipping", "delivered"];

const SECTION_TITLE_CLASS = "text-xs font-medium uppercase tracking-label text-muted";

export function OrderManager() {
  const { orders, deleteOrder } = useStore();
  const [isCreating, setIsCreating] = useState(false);

  const sortedOrders = useMemo(
    () =>
      [...orders].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    [orders],
  );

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
          onClick={() => setIsCreating((current) => !current)}
          className="rounded-card border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:cursor-pointer hover:bg-surface-strong"
        >
          {isCreating ? "Đóng" : "+ Tạo đơn hàng"}
        </button>
      </div>

      {isCreating ? (
        <OrderCreateForm onCreated={() => setIsCreating(false)} />
      ) : null}

      {sortedOrders.length === 0 ? (
        <div className="rounded-card border border-dashed border-border py-20 text-center">
          <p className="font-display text-2xl text-foreground">Chưa có đơn hàng</p>
          <p className="mt-2 text-sm text-muted">
            Đơn hàng sẽ xuất hiện khi khách thanh toán từ giỏ hàng.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {sortedOrders.map((order) => (
            <OrderRow key={order.id} order={order} onDelete={handleDelete} />
          ))}
        </div>
      )}
    </div>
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
          <p className="mt-2 flex items-center gap-2 text-xs">
            <span className="rounded-full border border-border px-2 py-0.5 text-muted">
              {PAYMENT_METHOD_LABELS[order.paymentMethod]}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 font-medium ${
                order.isPaid
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-amber-100 text-amber-700"
              }`}
            >
              {order.isPaid ? "Đã thanh toán" : "Chưa thanh toán"}
            </span>
            <button
              type="button"
              onClick={() => void togglePaid()}
              disabled={isMarkingPaid}
              className={
                order.isPaid
                  ? "text-muted underline-offset-4 hover:cursor-pointer hover:text-foreground hover:underline disabled:opacity-50"
                  : "rounded-full bg-foreground px-2.5 py-0.5 font-medium text-background hover:cursor-pointer hover:opacity-85 disabled:opacity-50"
              }
            >
              {order.isPaid ? "Huỷ xác nhận" : "Xác nhận đã nhận tiền"}
            </button>
            {hasPreOrderLine ? (
              <span className="rounded-full bg-accent px-2 py-0.5 font-medium text-accent-foreground">
                Có đặt trước
              </span>
            ) : null}
            <span className="rounded-full bg-accent px-2 py-0.5 font-medium text-accent-foreground">
              {ORDER_TYPE_LABELS[order.orderType]}
            </span>
            <span className="rounded-full bg-accent px-2 py-0.5 font-medium text-accent-foreground">
              {PRODUCT_DESIGN_MODE_LABELS[order.productDesignMode]}
            </span>
            {order.trackingNumber ? (
              <span className="rounded-full border border-border px-2 py-0.5 text-muted">
                Vận đơn: {order.trackingNumber}
              </span>
            ) : null}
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

        <div className="flex flex-col items-end gap-3">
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
          <select
            value={order.status}
            onChange={(event) => handleStatusChange(event.target.value as OrderStatus)}
            className="h-10 rounded-card border border-border bg-background px-3 text-sm text-foreground"
            aria-label={`Trạng thái đơn ${order.hash}`}
          >
            {ORDER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {ORDER_STATUS_LABELS[status]}
              </option>
            ))}
          </select>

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
                      {line.isPreOrder ? (
                        <span className="ml-2 rounded-full bg-accent px-1.5 py-0.5 text-[0.65rem] font-medium uppercase tracking-label text-accent-foreground">
                          Đặt trước
                        </span>
                      ) : null}
                    </span>
                    <span className="text-muted">{formatPrice(line.lineTotal)}</span>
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
