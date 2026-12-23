"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useToast } from "../ui/toast-context";
import {
  createOrderApi,
  deleteOrderApi,
  fetchOrdersApi,
  updateOrderApi,
  type CreateOrderInput,
} from "../../lib/orders-api";
import { fetchProductsApi } from "../../lib/products-api";
import { PRODUCTS } from "../../lib/products";
import type { Order, OrderStatus, Product } from "../../lib/types";
import { StoreContext, type StoreContextValue } from "./store-context";

/**
 * Central client store for the backend-hosted product catalogue and orders.
 * Listing and managing orders needs an access token (the admin app passes the
 * signed-in admin's); without one the order list stays empty and new orders
 * are placed as guest orders.
 */
interface StoreProviderProps {
  readonly children: ReactNode;
  readonly accessToken?: string | null;
}

export function StoreProvider({ children, accessToken = null }: StoreProviderProps) {
  const { showToast } = useToast();
  const [products, setProducts] = useState<readonly Product[]>([]);
  const [orders, setOrders] = useState<readonly Order[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [ordersError, setOrdersError] = useState<string | null>(null);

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

  const refreshOrders = useCallback(async () => {
    if (!accessToken) {
      setOrders([]);
      setOrdersError(null);
      return;
    }

    const result = await fetchOrdersApi(accessToken);
    if (result.ok) {
      setOrders(result.orders);
      setOrdersError(null);
      return;
    }

    setOrders([]);
    setOrdersError(result.message);
  }, [accessToken]);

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

  useEffect(() => {
    void refreshOrders();
  }, [refreshOrders]);

  const createOrderAction = useCallback(
    async (input: CreateOrderInput): Promise<Order | null> => {
      const result = await createOrderApi(input, accessToken ?? undefined);
      if (!result.ok) {
        showToast(result.message, "error");
        return null;
      }
      setOrders((current) => [result.order, ...current]);
      return result.order;
    },
    [accessToken, showToast],
  );

  const updateOrderStatusAction = useCallback(
    async (id: string, status: OrderStatus, trackingNumber?: string) => {
      if (!accessToken) {
        return;
      }
      const result = await updateOrderApi(accessToken, id, { status, trackingNumber });
      if (!result.ok) {
        showToast(result.message, "error");
        return;
      }
      const updated = result.order;
      setOrders((current) => current.map((order) => (order.id === id ? updated : order)));
    },
    [accessToken, showToast],
  );

  const setOrderPaidAction = useCallback(
    async (id: string, isPaid: boolean) => {
      if (!accessToken) {
        return false;
      }
      const result = await updateOrderApi(accessToken, id, { isPaid });
      if (!result.ok) {
        showToast(result.message, "error");
        return false;
      }
      const updated = result.order;
      setOrders((current) => current.map((order) => (order.id === id ? updated : order)));
      return true;
    },
    [accessToken, showToast],
  );

  const deleteOrderAction = useCallback(
    async (id: string) => {
      if (!accessToken) {
        return;
      }
      const result = await deleteOrderApi(accessToken, id);
      if (!result.ok) {
        showToast(result.message, "error");
        return;
      }
      setOrders((current) => current.filter((order) => order.id !== id));
    },
    [accessToken, showToast],
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      products,
      orders,
      isHydrated,
      productsError,
      ordersError,
      refreshProducts,
      refreshOrders,
      createOrder: createOrderAction,
      updateOrderStatus: updateOrderStatusAction,
      setOrderPaid: setOrderPaidAction,
      deleteOrder: deleteOrderAction,
    }),
    [
      products,
      orders,
      isHydrated,
      productsError,
      ordersError,
      refreshProducts,
      refreshOrders,
      createOrderAction,
      updateOrderStatusAction,
      deleteOrderAction,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
