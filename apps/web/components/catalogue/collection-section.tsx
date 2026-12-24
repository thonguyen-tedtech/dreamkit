"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useStore } from "@dreamkit/shared/components/store/store-context";
import { TYPE_LABELS } from "@dreamkit/shared/lib/products";
import type { CatalogueCollection, CatalogueItem } from "@dreamkit/shared/lib/types";
import { ArrowRightIcon } from "@/components/ui/icons";
import { CatalogueImage } from "./catalogue-image";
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

        {collection.videoUrl || collection.productId ? (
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
        ) : null}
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
