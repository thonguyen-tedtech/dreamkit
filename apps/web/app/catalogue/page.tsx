import type { Metadata } from "next";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { CatalogueView } from "@/components/catalogue/catalogue-view";
import styles from "@/components/catalogue/catalogue.module.css";

export const metadata: Metadata = {
  title: "Catalogue — Dreamkit",
  description:
    "Khám phá catalogue sản phẩm áo đấu Dreamkit — các bộ sưu tập thiết kế concept theo chủ đề.",
};

export default function CataloguePage() {
  return (
    <>
      <SiteHeader />
      <main className={styles.page}>
        <CatalogueView />
      </main>
      <SiteFooter />
    </>
  );
}
