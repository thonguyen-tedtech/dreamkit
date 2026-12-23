import { SUPPORT_HOTLINE } from "@/lib/faqs";

/**
 * Business contact details shown in the footer and on the policy pages.
 * Empty values are not rendered, so fill them in before going live.
 */
export const COMPANY = {
  name: "Dreamkit",
  /** Registered business name as printed on the business licence. */
  legalName: "",
  email: "",
  phone: SUPPORT_HOTLINE,
  /** Mã số thuế. */
  taxId: "",
  address: "84 Tống Phước Phổ, Hòa Cường, Đà Nẵng 550000, Việt Nam",
  facebookUrl: "https://www.facebook.com/dreamkitvn",
  zaloUrl: `https://zalo.me/${SUPPORT_HOTLINE}`,
} as const;

/** Formats a 10-digit Vietnamese phone number as "0934 907 570". */
export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 10
    ? `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`
    : phone;
}
