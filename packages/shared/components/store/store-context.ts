"use client";

import { createContext, useContext } from "react";
import type { CreateOrderInput } from "../../lib/orders-api";
import type { Order, OrderStatus, Product } from "../../lib/types";

export interface StoreContextValue {
  readonly products: readonly Product[];
  readonly isHydrated: boolean;
  readonly productsError: string | null;
  /**
   * Bumped after every order change made through the store (and by
   * refreshOrders). Order lists are fetched page by page with fetchOrdersApi
   * and refetch when this changes.
   */
  readonly ordersVersion: number;
  readonly refreshProducts: () => Promise<void>;
  readonly refreshOrders: () => void;
  readonly createOrder: (input: CreateOrderInput) => Promise<Order | null>;
  readonly updateOrderStatus: (
    id: string,
    status: OrderStatus,
    trackingNumber?: string,
  ) => Promise<void>;
  /** Admin: record whether the customer has paid (e.g. a bank transfer arrived). */
  readonly setOrderPaid: (id: string, isPaid: boolean) => Promise<boolean>;
  readonly deleteOrder: (id: string) => Promise<void>;
}

export const StoreContext = createContext<StoreContextValue | null>(null);

export function useStore(): StoreContextValue {
  const context = useContext(StoreContext);
  if (context === null) {
    throw new Error("useStore must be used within a StoreProvider");
  }
  return context;
}
