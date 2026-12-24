"use client";

import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import { useStore } from "@dreamkit/shared/components/store/store-context";
import { sortProducts } from "@/lib/catalog";

export function HeroProducts() {
  const { products, isHydrated } = useStore();
  const heroProducts = sortProducts(products, "latest").slice(0, 3);

  if (!isHydrated || heroProducts.length === 0) {
    return null;
  }

  return (
    <ul className="ml-auto hidden items-center gap-3 md:flex">
      {heroProducts.map((product) => (
        <li
          key={product.id}
          className="relative size-16 overflow-hidden rounded-card border border-accent-foreground/20"
        >
          <ImageWithFallback
            src={product.image}
            alt={product.name}
            fill
            sizes="64px"
            className="object-cover"
            fallbackClassName="bg-white/10 text-accent-foreground/60 backdrop-blur"
          />
        </li>
      ))}
    </ul>
  );
}
