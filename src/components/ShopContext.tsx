"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  FALLBACK_PRODUCTS,
  FALLBACK_SETTINGS,
  type Product,
  type SiteSettings,
} from "@/lib/products";
import { api } from "@/lib/api";

export interface CartItem {
  product: Product;
  qty: number;
  color: string;
}

// cart keys are "productId|color" so color variants are separate lines
const key = (id: string, color?: string) => `${id}|${color ?? ""}`;
const keyColor = (k: string) => k.split("|")[1] ?? "";

interface ShopState {
  products: Product[];
  settings: SiteSettings;
  items: CartItem[];
  count: number;
  subtotal: number;
  cartOpen: boolean;
  searchQuery: string;
  setCartOpen: (open: boolean) => void;
  setSearchQuery: (q: string) => void;
  addItem: (id: string, color?: string) => void;
  removeItem: (id: string) => void;
  setQty: (id: string, qty: number) => void;
  clearCart: () => void;
}

const ShopContext = createContext<ShopState | null>(null);

export function ShopProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>(FALLBACK_PRODUCTS);
  const [settings, setSettings] = useState<SiteSettings>(FALLBACK_SETTINGS);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [hydrated, setHydrated] = useState(false);

  // live catalog + site content from the PHP API (falls back to bundled data)
  useEffect(() => {
    api
      .getProducts()
      .then((p) => p.length && setProducts(p))
      .catch(() => {});
    api
      .getSettings()
      .then((s) => setSettings((prev) => ({ ...prev, ...s })))
      .catch(() => {});
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("rmb-cart");
      if (saved) setQuantities(JSON.parse(saved));
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) localStorage.setItem("rmb-cart", JSON.stringify(quantities));
  }, [quantities, hydrated]);

  const addItem = useCallback((id: string, color?: string) => {
    const k = key(id, color);
    setQuantities((q) => ({ ...q, [k]: (q[k] ?? 0) + 1 }));
    setCartOpen(true);
  }, []);

  const removeItem = useCallback((id: string) => {
    setQuantities((q) => {
      const next = { ...q };
      delete next[id];
      return next;
    });
  }, []);

  const clearCart = useCallback(() => setQuantities({}), []);

  const setQty = useCallback(
    (id: string, qty: number) => {
      if (qty <= 0) return removeItem(id);
      setQuantities((q) => ({ ...q, [id]: qty }));
    },
    [removeItem]
  );

  const { items, count, subtotal } = useMemo(() => {
    const items: CartItem[] = [];
    for (const p of products) {
      for (const k of Object.keys(quantities)) {
        if (k.split("|")[0] === p.id && quantities[k] > 0) {
          items.push({ product: p, qty: quantities[k], color: keyColor(k) });
        }
      }
    }
    return {
      items,
      count: items.reduce((n, i) => n + i.qty, 0),
      subtotal: items.reduce((n, i) => n + i.qty * i.product.price, 0),
    };
  }, [quantities, products]);

  const value: ShopState = {
    products,
    settings,
    items,
    count,
    subtotal,
    cartOpen,
    searchQuery,
    setCartOpen,
    setSearchQuery,
    addItem,
    removeItem,
    setQty,
    clearCart,
  };

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error("useShop must be used inside ShopProvider");
  return ctx;
}
