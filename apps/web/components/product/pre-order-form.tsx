"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { QuantityStepper } from "@/components/cart/cart-view";
import { useStore } from "@dreamkit/shared/components/store/store-context";
import { Button } from "@dreamkit/shared/components/ui/button";
import { Modal } from "@dreamkit/shared/components/ui/modal";
import { Spinner } from "@dreamkit/shared/components/ui/spinner";
import { COLOR_META } from "@dreamkit/shared/lib/products";
import { PRODUCT_SIZES, type ProductSize } from "@dreamkit/shared/lib/product-sizes";
import type { ColorKey, Order, Product } from "@dreamkit/shared/lib/types";
import { formatPrice, productImageForColor } from "@dreamkit/shared/lib/products";
import Image from "next/image";
import Link from "next/link";
import { BankTransferPanel } from "@/components/payment/bank-transfer-panel";
import { cn } from "@dreamkit/shared/lib/cn";
import { ColorSwatches } from "@dreamkit/shared/components/ui/color-swatches";
import { preOrderFormSchema, type PreOrderFormType } from "./pre-order-form.schema";

interface PreOrderFormProps {
  readonly product: Product;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

const INPUT_CLASS =
  "w-full rounded-card border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-foreground";

/** Modal form collecting size/color/qty + contact details, submitted as a single-item order. */
export default function PreOrderForm({ product, isOpen, onClose }: PreOrderFormProps) {
  const { createOrder } = useStore();
  const [selectedColor, setSelectedColor] = useState<ColorKey>(product.primaryColor);
  const [selectedSize, setSelectedSize] = useState<ProductSize>("M");
  const [quantity, setQuantity] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PreOrderFormType>({
    resolver: zodResolver(preOrderFormSchema),
    defaultValues: {
      name: "",
      phone: "",
      address: "",
      note: "",
    },
  });

  function handleClose() {
    onClose();
    setCreatedOrder(null);
    setSubmitError(null);
    setSelectedColor(product.primaryColor);
    setSelectedSize("M");
    setQuantity(1);
    reset();
  }

  async function onSubmit(data: PreOrderFormType) {
    setSubmitError(null);
    setIsSubmitting(true);

    const order = await createOrder({
      items: [
        {
          productId: product.id,
          color: selectedColor,
          customizationDetails: [{ size: selectedSize, quantity }],
        },
      ],
      // Pre-orders are prepaid by bank transfer; the API enforces this too.
      paymentMethod: "bank",
      address: data.address.trim(),
      name: data.name.trim(),
      phone: data.phone.trim(),
      note: data.note.trim() || undefined,
    });

    setIsSubmitting(false);

    if (!order) {
      setSubmitError("Không thể tạo đơn đặt trước. Vui lòng thử lại.");
      return;
    }

    setCreatedOrder(order);
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={createdOrder ? "Thanh toán đơn đặt trước" : "Đặt trước sản phẩm"}
      description={
        createdOrder
          ? `Mã đơn ${createdOrder.hash} · ${formatPrice(createdOrder.total)}`
          : product.name
      }
    >
      {createdOrder ? (
        <div className="flex flex-col gap-4">
          {createdOrder.payment ? (
            <BankTransferPanel payment={createdOrder.payment} orderHash={createdOrder.hash} />
          ) : (
            <p className="text-sm text-foreground">
              Đã ghi nhận đơn đặt trước. Dreamkit sẽ liên hệ để hướng dẫn thanh toán.
            </p>
          )}
          <p className="text-center text-xs text-muted">
            Bạn có thể xem lại mã QR bất cứ lúc nào tại{" "}
            <Link
              href={`/track-order?hash=${encodeURIComponent(createdOrder.hash)}`}
              className="font-medium text-forest underline underline-offset-4"
            >
              Tra cứu đơn hàng
            </Link>
            .
          </p>
          <Button type="button" size="lg" className="w-full" onClick={handleClose}>
            Tôi đã chuyển khoản
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
          <div className="flex items-center gap-4">
            <div className="relative size-24 shrink-0 overflow-hidden rounded-card border border-border bg-surface">
              <Image
                src={productImageForColor(product, selectedColor)}
                alt={`${product.name} – ${COLOR_META[selectedColor].label}`}
                fill
                sizes="96px"
                className="object-cover"
              />
            </div>
            {product.colors.length > 1 ? (
              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium uppercase tracking-label text-foreground">
                  Màu sắc — {COLOR_META[selectedColor].label}
                </span>
                <ColorSwatches
                  colors={product.colors}
                  selectedColor={selectedColor}
                  onSelect={setSelectedColor}
                />
              </div>
            ) : (
              <span className="text-xs font-medium uppercase tracking-label text-foreground">
                Màu sắc — {COLOR_META[selectedColor].label}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium uppercase tracking-label text-foreground">
              Kích cỡ
            </span>
            <ul className="flex flex-wrap gap-2">
              {PRODUCT_SIZES.map((option) => (
                <li key={option}>
                  <button
                    type="button"
                    onClick={() => setSelectedSize(option)}
                    aria-pressed={selectedSize === option}
                    className={cn(
                      "flex h-10 min-w-10 items-center justify-center rounded-card border px-3 text-sm font-medium hover:cursor-pointer",
                      selectedSize === option
                        ? "border-foreground bg-foreground text-background"
                        : "border-border text-foreground hover:bg-surface",
                    )}
                  >
                    {option}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-label text-foreground">
              Số lượng
            </span>
            <QuantityStepper
              quantity={quantity}
              onChange={(next) => setQuantity(Math.max(1, next))}
            />
          </div>

          <div>
            <input {...register("name")} placeholder="Họ và tên" className={INPUT_CLASS} />
            {errors.name ? <p className="mt-1 text-xs text-red-600">{errors.name.message}</p> : null}
          </div>
          <div>
            <input {...register("phone")} placeholder="Số điện thoại" className={INPUT_CLASS} />
            {errors.phone ? <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p> : null}
          </div>
          <div>
            <textarea
              {...register("address")}
              placeholder="Địa chỉ giao hàng"
              rows={2}
              className={`${INPUT_CLASS} min-h-16 py-3`}
            />
            {errors.address ? (
              <p className="mt-1 text-xs text-red-600">{errors.address.message}</p>
            ) : null}
          </div>
          <div>
            <textarea
              {...register("note")}
              placeholder="Ghi chú (tuỳ chọn)"
              rows={3}
              className={`${INPUT_CLASS} min-h-24 py-3`}
            />
            {errors.note ? <p className="mt-1 text-xs text-red-600">{errors.note.message}</p> : null}
          </div>

          <div className="flex items-center justify-between rounded-card bg-surface px-4 py-3 text-sm">
            <span className="text-muted">Thanh toán trước</span>
            <span className="font-display text-lg font-semibold text-forest">
              {formatPrice(product.price * quantity)}
            </span>
          </div>
          <p className="-mt-2 text-xs leading-relaxed text-muted">
            Đơn đặt trước cần thanh toán trước 100% qua chuyển khoản. Mã QR thanh toán hiện ra
            sau khi bạn xác nhận.
          </p>

          {submitError ? <p className="text-xs text-red-600">{submitError}</p> : null}

          <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? <Spinner /> : null}
            Xác nhận và thanh toán
          </Button>
        </form>
      )}
    </Modal>
  );
}
