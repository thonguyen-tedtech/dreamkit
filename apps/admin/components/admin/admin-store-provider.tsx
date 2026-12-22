"use client";

import type { ReactNode } from "react";
import { StoreProvider } from "@dreamkit/shared/components/store/store-provider";
import { useAuth } from "@/components/auth/auth-context";

/** Store (products + all orders) authorised with the signed-in admin's token. */
export function AdminStoreProvider({ children }: { children: ReactNode }) {
  const { accessToken } = useAuth();
  return <StoreProvider accessToken={accessToken}>{children}</StoreProvider>;
}
