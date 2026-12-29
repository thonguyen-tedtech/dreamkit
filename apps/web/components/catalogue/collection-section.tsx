"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useStore } from "@dreamkit/shared/components/store/store-context";
import { TYPE_LABELS } from "@dreamkit/shared/lib/products";
import type { CatalogueCollection, CatalogueItem } from "@dreamkit/shared/lib/types";
import { ArrowRightIcon } from "@/components/ui/icons";
import { CatalogueImage } from "./catalogue-image";
import { SizeChartDialog } from "./size-chart";
import styles from "./catalogue.module.css";

const PreOrderForm = dynamic(() => import("@/components/product/pre-order-form"), {
  ssr: false,
});

interface CollectionSectionProps {
  readonly collection: CatalogueCollection;
  readonly priorityImages?: boolean;
  readonly onImageOpen?: (item: CatalogueItem) => void;
}

export function CollectionSection({
  collection,
  priorityImages = false,
  onImageOpen,
}: CollectionSectionProps) {
  const { products } = useStore();
  const [isPreOrderFormOpen, setIsPreOrderFormOpen] = useState(false);
  const [isSizeChartOpen, setIsSizeChartOpen] = useState(false);
  const preOrderProduct =
    collection.isPreOrder && collection.productId
      ? products.find((product) => product.id === collection.productId)
      : undefined;
  const typeLabel = collection.productType ? TYPE_LABELS[collection.productType] : "";
  const titlePrefix = collection.title.toLowerCase().startsWith(typeLabel.toLowerCase())
    ? collection.title.slice(0, typeLabel.length)
    : "";
  const title = collection.title.slice(titlePrefix.length);

  return (
    <section aria-labelledby={`collection-${collection.id}`} className="flex flex-col gap-6 md:gap-8">
      <div className="flex flex-col items-start gap-4 md:gap-5">
        <h2
          id={`collection-${collection.id}`}
          className={styles.collectionTitle}
        >
          {titlePrefix}
          <span>
            {title}
            {collection.isPreOrder && !/\(pre-order\)$/i.test(title) ? " (Pre-order)" : null}
          </span>
        </h2>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {collection.videoUrl ? (
            <a
              href={collection.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.action}
            >
              <VideoIcon />
              Xem video
            </a>
          ) : null}
          <button
            type="button"
            onClick={() => setIsSizeChartOpen(true)}
            className={`${styles.action} cursor-pointer`}
          >
            <RulerIcon />
            Bảng size
          </button>
          {collection.productId ? (
            <Link
              href={`/shop/${collection.productId}`}
              className={styles.action}
            >
              Xem chi tiết sản phẩm
              <ArrowRightIcon size={14} />
            </Link>
          ) : null}
          {preOrderProduct ? (
            <button
              type="button"
              onClick={() => setIsPreOrderFormOpen(true)}
              className="btn-gold min-h-10 cursor-pointer px-5 text-xs"
            >
              Đặt trước
            </button>
          ) : null}
        </div>
      </div>

      <ul className={styles.cards}>
        {collection.items.map((item, index) => (
          <li key={item.id}>
            <CatalogueImage
              item={item}
              priority={priorityImages && index < 2}
              onOpen={onImageOpen}
            />
          </li>
        ))}
      </ul>

      <SizeChartDialog isOpen={isSizeChartOpen} onClose={() => setIsSizeChartOpen(false)} />

      {preOrderProduct && isPreOrderFormOpen ? (
        <PreOrderForm
          product={preOrderProduct}
          isOpen={isPreOrderFormOpen}
          onClose={() => setIsPreOrderFormOpen(false)}
        />
      ) : null}
    </section>
  );
}

function VideoIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 3v18l15-9L5 3Z" fill="currentColor" />
    </svg>
  );
}

function RulerIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.4 2.4 0 0 1 0-3.4l2.6-2.6a2.4 2.4 0 0 1 3.4 0ZM14.5 12.5l2-2M11.5 9.5l2-2M8.5 6.5l2-2M17.5 15.5l2-2" />
    </svg>
  );
}
