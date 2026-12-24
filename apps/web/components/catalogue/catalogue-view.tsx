"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ColorFilter } from "@/components/product/color-filter";
import { Container } from "@dreamkit/shared/components/ui/container";
import { Spinner } from "@dreamkit/shared/components/ui/spinner";
import { useStore } from "@dreamkit/shared/components/store/store-context";
import { useCatalogueFilter } from "@/hooks/use-catalogue-filter";
import { SUPPORT_HOTLINE } from "@/lib/faqs";
import {
  buildCatalogueCollectionsFromProducts,
  getCatalogueFilterColors,
} from "@/lib/catalogue";
import type { CatalogueItem } from "@dreamkit/shared/lib/types";
import { CatalogueLightbox } from "./catalogue-lightbox";
import { CategoryTabs } from "./category-tabs";
import { CollectionSection } from "./collection-section";
import styles from "./catalogue.module.css";

export function CatalogueView() {
  const { products, isHydrated } = useStore();
  const collections = useMemo(
    () => buildCatalogueCollectionsFromProducts(products),
    [products],
  );

  const {
    activeColors,
    activeType,
    typeFilteredCollections,
    filteredCollections,
    toggleColor,
    setActiveType,
    clearFilters,
    isFiltering,
  } = useCatalogueFilter(collections);

  const filterColors = useMemo(
    () => getCatalogueFilterColors(typeFilteredCollections),
    [typeFilteredCollections],
  );

  const [lightboxItemId, setLightboxItemId] = useState<string | null>(null);
  const visibleItems = useMemo(
    () => filteredCollections.flatMap((collection) => collection.items),
    [filteredCollections],
  );
  const lightboxIndex = lightboxItemId
    ? visibleItems.findIndex((entry) => entry.id === lightboxItemId)
    : -1;

  function handleImageOpen(item: CatalogueItem) {
    setLightboxItemId(item.id);
  }

  return (
    <Container className={styles.shell}>
      <header className={styles.heading}>
        <h1 className="font-display font-bold uppercase">Catalogue sản phẩm</h1>
        <p>Thiết kế &amp; sản xuất tại Việt Nam</p>
        {collections.length > 0 ? (
          <p>{collections.length} bộ sưu tập thiết kế áo đấu</p>
        ) : null}
      </header>

      <div className={styles.toolbar}>
        <CategoryTabs activeType={activeType} onSelect={setActiveType} />
        {filterColors.length > 0 || isFiltering ? (
          <div className={styles.colorFilter}>
            <ColorFilter
              colors={filterColors}
              activeColors={activeColors}
              onToggle={toggleColor}
              onClear={clearFilters}
              isFiltering={isFiltering}
            />
          </div>
        ) : null}
      </div>

      <p className="sr-only" role="status">
        {isHydrated ? `${filteredCollections.length} bộ sưu tập phù hợp` : ""}
      </p>
      {!isHydrated && collections.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-20 text-center">
          <Spinner />
          <p className="text-sm text-muted">Đang tải bộ sưu tập…</p>
        </div>
      ) : filteredCollections.length > 0 ? (
        <div className="flex flex-col gap-14 md:gap-20">
          {filteredCollections.map((collection, index) => (
            <CollectionSection
              key={collection.id}
              collection={collection}
              priorityImages={index === 0}
              onImageOpen={handleImageOpen}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-border px-5 py-16 text-center">
          <p className="font-display text-2xl text-foreground">
            {collections.length === 0
              ? "Chưa có bộ sưu tập nào"
              : typeFilteredCollections.length === 0
                ? "Không có bộ sưu tập trong danh mục này"
                : "Không có thiết kế phù hợp"}
          </p>
          <p className="text-sm text-muted">
            {collections.length === 0
              ? "Các bộ sưu tập mới sẽ được cập nhật tại đây."
              : typeFilteredCollections.length === 0
                ? "Thử chọn danh mục khác ở trên."
                : "Thử bỏ bớt bộ lọc màu để xem thêm bộ sưu tập."}
          </p>
          {isFiltering ? (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-2 text-xs font-medium uppercase tracking-label text-foreground underline underline-offset-4 hover:cursor-pointer"
            >
              Xoá bộ lọc
            </button>
          ) : null}
        </div>
      )}

      <section
        aria-labelledby="catalogue-contact"
        className="mt-6 rounded-card border border-border bg-surface px-6 py-10 text-center sm:px-10"
      >
        <h2
          id="catalogue-contact"
          className="font-display text-2xl uppercase tracking-[0.12em] text-foreground sm:text-3xl"
        >
          Liên hệ đặt hàng
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-muted">
          Yêu thích một thiết kế trong catalogue? Liên hệ Dreamkit để tuỳ biến
          theo bản sắc đội bóng của bạn.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
          <a
            href={`tel:${SUPPORT_HOTLINE}`}
            className="btn-gold h-11 px-6 text-xs"
          >
            Hotline {SUPPORT_HOTLINE}
          </a>
          <Link
            href="/#custom"
            className={styles.action}
          >
            Liên hệ thiết kế
          </Link>
        </div>
      </section>

      {lightboxIndex >= 0 ? (
        <CatalogueLightbox
          items={visibleItems}
          index={lightboxIndex}
          onClose={() => setLightboxItemId(null)}
          onNavigate={(nextIndex) => setLightboxItemId(visibleItems[nextIndex].id)}
        />
      ) : null}
    </Container>
  );
}
