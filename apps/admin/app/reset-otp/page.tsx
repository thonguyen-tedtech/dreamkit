import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetOtpView } from "@/components/auth/reset-otp-view";

export const metadata: Metadata = {
  title: "Đặt lại xác thực hai bước — Admin Dreamkit",
  robots: { index: false, follow: false },
};

export default function ResetOtpPage() {
  return (
    <Suspense>
      <ResetOtpView />
    </Suspense>
  );
}
