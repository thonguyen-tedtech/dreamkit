import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";
import { SecuritySettings } from "@/components/admin/security-settings";

export const metadata: Metadata = {
  title: "Cài đặt — Admin Dreamkit",
};

export default function AdminSettingsPage() {
  return (
    <AdminShell>
      <div className="flex flex-col gap-8">
        <div>
          <h1 className="font-display text-3xl text-foreground">Cài đặt</h1>
          <p className="mt-2 text-sm text-muted">Bảo mật tài khoản quản trị.</p>
        </div>
        <SecuritySettings />
      </div>
    </AdminShell>
  );
}
