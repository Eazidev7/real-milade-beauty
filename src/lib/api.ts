import type { Coupon, Order, Product, SiteSettings } from "./products";

// In production the PHP API sits next to the site (/api).
// In dev, point NEXT_PUBLIC_API_URL at the PHP server (see .env.local).
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "/api";

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      (data as { error?: string }).error || `Request failed (${res.status})`
    );
  }
  return data as T;
}

export interface NewOrder {
  name?: string;
  email: string;
  phone?: string;
  address?: string;
  state?: string;
  channel: "whatsapp" | "nomba" | "pod";
  coupon?: string;
  items: { id: string; qty: number; color?: string }[];
}

export interface TrackResult {
  reference: string;
  customerName: string;
  items: { name: string; qty: number }[];
  total: number;
  channel: string;
  status: string;
  createdAt: string;
}

export const api = {
  // ---- public ----
  getProducts: () => req<Product[]>("/products.php"),
  getSettings: () => req<SiteSettings>("/settings.php"),
  createOrder: (order: NewOrder) =>
    req<{
      reference: string;
      subtotal: number;
      discount: number;
      coupon: string;
      deliveryFee: number;
      total: number;
      checkoutLink?: string;
    }>("/orders.php", {
      method: "POST",
      body: JSON.stringify(order),
    }),
  trackOrder: (reference: string, email: string) =>
    req<TrackResult>(
      `/track.php?reference=${encodeURIComponent(reference)}&email=${encodeURIComponent(email)}`
    ),
  verifyNomba: (reference: string) =>
    req<{
      verified: boolean;
      reference: string;
      amount: number;
      currency: string;
      channel: string;
    }>(`/nomba_verify.php?reference=${encodeURIComponent(reference)}`),
  validateCoupon: (code: string, subtotal: number) =>
    req<{
      valid: boolean;
      code: string;
      type: "percent" | "fixed";
      value: number;
      discount: number;
      total: number;
    }>("/coupons.php?action=validate", {
      method: "POST",
      body: JSON.stringify({ code, subtotal }),
    }),

  // ---- auth ----
  login: (password: string) =>
    req<{ ok: boolean }>("/auth.php?action=login", {
      method: "POST",
      body: JSON.stringify({ password }),
    }),
  logout: () => req<{ ok: boolean }>("/auth.php?action=logout", { method: "POST" }),
  checkAuth: () => req<{ authed: boolean }>("/auth.php?action=check"),
  changePassword: (current: string, next: string) =>
    req<{ ok: boolean }>("/auth.php?action=password", {
      method: "POST",
      body: JSON.stringify({ current, new: next }),
    }),

  // ---- admin: products ----
  adminProducts: () => req<Product[]>("/products.php?all=1"),
  createProduct: (p: Partial<Product>) =>
    req<Product>("/products.php", { method: "POST", body: JSON.stringify(p) }),
  updateProduct: (id: string, p: Partial<Product>) =>
    req<Product>(`/products.php?id=${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(p),
    }),
  deleteProduct: (id: string) =>
    req<{ ok: boolean }>(`/products.php?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  // ---- admin: orders ----
  getOrders: () => req<Order[]>("/orders.php"),
  setOrderStatus: (id: number, status: string) =>
    req<{ ok: boolean }>(`/orders.php?id=${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  deleteOrder: (id: number) =>
    req<{ ok: boolean }>(`/orders.php?id=${id}`, { method: "DELETE" }),

  // ---- admin: coupons ----
  getCoupons: () => req<Coupon[]>("/coupons.php"),
  createCoupon: (c: Partial<Coupon>) =>
    req<Coupon>("/coupons.php", { method: "POST", body: JSON.stringify(c) }),
  updateCoupon: (id: number, c: Partial<Coupon>) =>
    req<Coupon>(`/coupons.php?id=${id}`, {
      method: "PUT",
      body: JSON.stringify(c),
    }),
  deleteCoupon: (id: number) =>
    req<{ ok: boolean }>(`/coupons.php?id=${id}`, { method: "DELETE" }),

  // ---- admin: settings ----
  saveSettings: (s: SiteSettings) =>
    req<{ ok: boolean }>("/settings.php", {
      method: "PUT",
      body: JSON.stringify(s),
    }),

  // ---- admin: image upload ----
  uploadImage: async (file: File): Promise<{ path: string }> => {
    const form = new FormData();
    form.append("image", file);
    const res = await fetch(`${API_URL}/upload.php`, {
      method: "POST",
      credentials: "include",
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Upload failed");
    return data;
  },
};
