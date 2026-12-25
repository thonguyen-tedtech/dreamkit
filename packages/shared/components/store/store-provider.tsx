"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useToast } from "../ui/toast-context";
import {
  createOrderApi,
  deleteOrderApi,
  updateOrderApi,
  type CreateOrderInput,
} from "../../lib/orders-api";
import { fetchProductsApi } from "../../lib/products-api";
import { PRODUCTS } from "../../lib/products";
import type { Order, OrderStatus, Product } from "../../lib/types";
import { StoreContext, type StoreContextValue } from "./store-context";

/**
 * Central client store for the backend-hosted product catalogue and order
 * changes (lists are fetched page by page with fetchOrdersApi). Managing
 * orders needs a signed-in admin (the browser sends the
 * API's HttpOnly session cookie); otherwise the order list stays empty and new
 * orders are placed as guest orders.
 */
interface StoreProviderProps {
  readonly children: ReactNode;
  /** True for a signed-in admin (session cookie): edits orders. */
  readonly isAuthenticated?: boolean;
}

export function StoreProvider({ children, isAuthenticated = false }: StoreProviderProps) {
  const { showToast } = useToast();
  const [products, setProducts] = useState<readonly Product[]>([]);
  const [ordersVersion, setOrdersVersion] = useState(0);
  const [isHydrated, setIsHydrated] = useState(false);
  const [productsError, setProductsError] = useState<string | null>(null);

  const refreshProducts = useCallback(async () => {
    const result = await fetchProductsApi();

    if (result.ok) {
      setProducts(result.products);
      setProductsError(null);
      return;
    }

    setProducts(PRODUCTS);
    setProductsError(result.message);
    showToast(result.message, "error");
  }, [showToast]);

  const refreshOrders = useCallback(() => {
    setOrdersVersion((version) => version + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      await refreshProducts();
      if (!cancelled) {
        setIsHydrated(true);
      }
    }

    void hydrate();

    return () => {
      cancelled = true;
    };
  }, [refreshProducts]);

  const createOrderAction = useCallback(
    async (input: CreateOrderInput): Promise<Order | null> => {
      const result = await createOrderApi(input);
      if (!result.ok) {
        showToast(result.message, "error");
        return null;
      }
      refreshOrders();
      return result.order;
    },
    [isAuthenticated, refreshOrders, showToast],
  );

  const updateOrderStatusAction = useCallback(
    async (id: string, status: OrderStatus, trackingNumber?: string) => {
      if (!isAuthenticated) {
        return;
      }
      const result = await updateOrderApi(id, { status, trackingNumber });
      if (!result.ok) {
        showToast(result.message, "error");
        return;
      }
      refreshOrders();
    },
    [isAuthenticated, refreshOrders, showToast],
  );

  const setOrderPaidAction = useCallback(
    async (id: string, isPaid: boolean) => {
      if (!isAuthenticated) {
        return false;
      }
      const result = await updateOrderApi(id, { isPaid });
      if (!result.ok) {
        showToast(result.message, "error");
        return false;
      }
      refreshOrders();
      return true;
    },
    [isAuthenticated, refreshOrders, showToast],
  );

  const deleteOrderAction = useCallback(
    async (id: string) => {
      if (!isAuthenticated) {
        return;
      }
      const result = await deleteOrderApi(id);
      if (!result.ok) {
        showToast(result.message, "error");
        return;
      }
      refreshOrders();
    },
    [isAuthenticated, refreshOrders, showToast],
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      products,
      ordersVersion,
      isHydrated,
      productsError,
      refreshProducts,
      refreshOrders,
      createOrder: createOrderAction,
      updateOrderStatus: updateOrderStatusAction,
      setOrderPaid: setOrderPaidAction,
      deleteOrder: deleteOrderAction,
    }),
    [
      products,
      ordersVersion,
      isHydrated,
      productsError,
      refreshProducts,
      refreshOrders,
      createOrderAction,
      updateOrderStatusAction,
      deleteOrderAction,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
