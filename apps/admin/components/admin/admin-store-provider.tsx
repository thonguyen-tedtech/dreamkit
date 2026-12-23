"use client";

import type { ReactNode } from "react";
import { StoreProvider } from "@dreamkit/shared/components/store/store-provider";
import { useAuth } from "@/components/auth/auth-context";

/** Store (products + all orders) for the signed-in admin (session cookie). */
export function AdminStoreProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  return <StoreProvider isAuthenticated={isAuthenticated}>{children}</StoreProvider>;
}
