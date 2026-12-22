"use client";

import { memo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { formatPrice } from "@dreamkit/shared/lib/products";
import type { ColorKey, Product, ProductImage } from "@dreamkit/shared/lib/types";
import { ColorSwatches } from "./color-swatches";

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
    <article className="group flex h-full flex-col rounded-panel border border-border bg-background p-3 shadow-card transition-transform duration-300 hover:-translate-y-1">
      <div className="relative aspect-square overflow-hidden rounded-card bg-surface">
        {product.isNew ? (
          <span className="btn-gold absolute left-3 top-3 z-10 px-3 py-1 text-[0.625rem]">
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
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        </Link>
      </div>

      <div className="flex flex-1 flex-col gap-2 px-2 pb-2 pt-4">
        <span className="text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-highlight">
          {product.category}
        </span>
        <Link href={`/shop/${product.id}`}>
          <h3 className="text-sm font-medium leading-snug text-foreground transition-colors hover:text-forest-soft">
            {product.name}
          </h3>
        </Link>
        <div className="mt-auto flex items-center justify-between pt-1">
          <span className="font-display text-base font-semibold text-forest">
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
