import type { Metadata } from "next";
import { PolicyPageView } from "@/components/policy/policy-page-view";
import { getPolicyPage } from "@/lib/policies";

const page = getPolicyPage("chinh-sach-thanh-toan");

export const metadata: Metadata = {
  title: `${page.title} — Dreamkit`,
  description: page.description,
};

export default function Page() {
  return <PolicyPageView page={page} />;
}
