"use client";

import { CATALOGUE_TYPE_TABS } from "@/lib/catalogue";
import { TYPE_LABELS } from "@dreamkit/shared/lib/products";
import type { ProductType } from "@dreamkit/shared/lib/types";
import styles from "./catalogue.module.css";

interface CategoryTabsProps {
  activeType: ProductType;
  onSelect: (type: ProductType) => void;
}

/** Filters catalogue collections by product category (Set / Jersey / Polo). */
export function CategoryTabs({ activeType, onSelect }: CategoryTabsProps) {
  return (
    <div
      role="group"
      aria-label="Lọc theo loại sản phẩm"
      className={styles.tabs}
    >
      {CATALOGUE_TYPE_TABS.map((type) => {
        const isActive = type === activeType;
        return (
          <button
            key={type}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelect(type)}
          >
            {TYPE_LABELS[type]}
          </button>
        );
      })}
    </div>
  );
}
