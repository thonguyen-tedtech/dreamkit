"use client";

import { memo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { formatPrice } from "@dreamkit/shared/lib/products";
import type { ColorKey, Product, ProductImage } from "@dreamkit/shared/lib/types";
import { ColorSwatches } from "@dreamkit/shared/components/ui/color-swatches";

interface ProductCardProps {
  product: Product;
  /** First card in the viewport can opt into priority loading. */
  priority?: boolean;
}

function ProductCardImpl({ product, priority = false }: ProductCardProps) {
  const [selectedColor, setSelectedColor] = useState<ColorKey>(product.primaryColor);

  const images: readonly ProductImage[] = product.images?.length
    ? product.images
    : [{ url: product.image, color: product.primaryColor }];
  const activeImage = images.find((image) => image.color === selectedColor) ?? images[0];

  return (
    <article className="group flex h-full min-w-0 flex-col rounded-2xl border border-border bg-background p-2 shadow-card transition-transform duration-300 hover:-translate-y-1 sm:rounded-panel sm:p-3">
      <div className="relative aspect-square overflow-hidden rounded-xl bg-surface sm:rounded-card">
        {product.isNew ? (
          <span className="btn-gold absolute left-2 top-2 z-10 px-2.5 py-0.5 text-[0.6rem] sm:left-3 sm:top-3 sm:px-3 sm:py-1 sm:text-[0.625rem]">
            Mới
          </span>
        ) : null}

        <Link href={`/shop/${product.id}`} aria-label={product.name} className="absolute inset-0 block">
          <Image
            key={activeImage.url}
            src={activeImage.url}
            alt={product.name}
            fill
            priority={priority}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover text-transparent transition-transform duration-500 ease-out group-hover:scale-105"
          />
        </Link>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5 px-1 pb-1 pt-3 sm:gap-2 sm:px-2 sm:pb-2 sm:pt-4">
        <span className="truncate text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-highlight sm:text-[0.68rem] sm:tracking-[0.12em]">
          {product.category}
        </span>
        <Link href={`/shop/${product.id}`}>
          <h3 className="line-clamp-2 text-[0.8rem] font-medium leading-snug text-foreground transition-colors hover:text-forest-soft sm:text-sm">
            {product.name}
          </h3>
        </Link>
        <div className="mt-auto flex flex-col items-start gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <span className="whitespace-nowrap font-display text-[0.95rem] font-semibold text-forest sm:text-base">
            {formatPrice(product.price)}
          </span>
          <ColorSwatches
            colors={product.colors}
            selectedColor={selectedColor}
            onSelect={setSelectedColor}
          />
        </div>
      </div>
    </article>
  );
}

/** Memoised so re-filtering only re-renders cards whose props changed. */
export const ProductCard = memo(ProductCardImpl);
