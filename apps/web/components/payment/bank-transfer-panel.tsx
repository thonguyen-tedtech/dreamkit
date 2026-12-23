"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { useToast } from "@dreamkit/shared/components/ui/toast-context";
import { formatPrice } from "@dreamkit/shared/lib/products";
import type { BankTransferInstructions } from "@dreamkit/shared/lib/types";
import { cn } from "@dreamkit/shared/lib/cn";

interface BankTransferPanelProps {
  readonly payment: BankTransferInstructions;
  readonly orderHash: string;
  readonly className?: string;
}

/**
 * VietQR code plus the transfer details, each copyable. Scanning the code in
 * any Vietnamese banking app pre-fills account, amount and transfer content.
 */
export function BankTransferPanel({ payment, orderHash, className }: BankTransferPanelProps) {
  const { showToast } = useToast();
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(payment.qrPayload, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 480,
      color: { dark: "#0f271d", light: "#ffffff" },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [payment.qrPayload]);

  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      showToast(`Đã sao chép ${label.toLowerCase()}.`, "success");
    } catch {
      showToast("Không thể sao chép. Vui lòng sao chép thủ công.", "error");
    }
  }

  const rows: { label: string; value: string; copyValue?: string; emphasis?: boolean }[] = [
    { label: "Ngân hàng", value: payment.bankName },
    { label: "Số tài khoản", value: payment.accountNumber, copyValue: payment.accountNumber },
    { label: "Chủ tài khoản", value: payment.accountName },
    { label: "Số tiền", value: formatPrice(payment.amount), copyValue: String(payment.amount), emphasis: true },
    { label: "Nội dung", value: payment.transferContent, copyValue: payment.transferContent, emphasis: true },
  ];

  return (
    <div className={cn("flex flex-col gap-5", className)}>
      <div className="flex flex-col items-center gap-3">
        <div className="grid size-56 place-items-center rounded-card border border-border bg-white p-2 shadow-card">
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- generated data URL
            <img
              src={qrDataUrl}
              alt={`Mã VietQR thanh toán ${formatPrice(payment.amount)} cho đơn ${orderHash}`}
              className="size-full"
            />
          ) : (
            <span className="text-xs text-muted">Đang tạo mã QR…</span>
          )}
        </div>
        {qrDataUrl ? (
          <a
            href={qrDataUrl}
            download={`dreamkit-${orderHash}.png`}
            className="text-xs font-medium uppercase tracking-label text-forest underline-offset-4 hover:underline"
          >
            Tải mã QR
          </a>
        ) : null}
        <p className="text-center text-xs text-muted">
          Mở ứng dụng ngân hàng và quét mã để chuyển khoản.
        </p>
      </div>

      <dl className="divide-y divide-border rounded-card border border-border bg-surface text-sm">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-3 px-4 py-2.5">
            <dt className="text-muted">{row.label}</dt>
            <dd className="flex min-w-0 items-center gap-2">
              <span
                className={cn(
                  "truncate text-right",
                  row.emphasis ? "font-semibold text-forest" : "text-foreground",
                )}
              >
                {row.value}
              </span>
              {row.copyValue ? (
                <button
                  type="button"
                  onClick={() => void copy(row.label, row.copyValue!)}
                  aria-label={`Sao chép ${row.label.toLowerCase()}`}
                  className="shrink-0 rounded-full border border-border px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide text-muted transition-colors hover:cursor-pointer hover:border-forest hover:text-forest"
                >
                  Sao chép
                </button>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>

      <p className="rounded-card bg-gold/15 px-4 py-3 text-xs leading-relaxed text-foreground">
        Vui lòng chuyển <strong>đúng số tiền</strong> và <strong>đúng nội dung</strong>. Đơn đặt
        trước chỉ được xác nhận sau khi Dreamkit nhận được thanh toán.
      </p>
    </div>
  );
}
