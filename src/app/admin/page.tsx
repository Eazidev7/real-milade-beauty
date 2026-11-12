"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Leaf,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import {
  FALLBACK_SETTINGS,
  formatNaira,
  type Coupon,
  type Order,
  type Product,
  type SiteSettings,
} from "@/lib/products";
import { CATEGORY_ICONS } from "@/components/Categories";

type Tab = "overview" | "products" | "orders" | "coupons" | "content" | "account";

const ORDER_STATUSES = [
  "pending",
  "paid",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
];

const inputCls =
  "w-full rounded-lg border border-blush-200 bg-white px-3 py-2 text-sm outline-none focus:border-forest-600";
const btnPrimary =
  "inline-flex items-center gap-2 rounded-full bg-forest-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest-900 disabled:opacity-50";
const btnGhost =
  "inline-flex items-center gap-2 rounded-full border border-blush-200 px-4 py-2 text-sm font-semibold text-ink hover:bg-blush-100";

export default function AdminPage() {
  const [authed, setAuthed] = useState<boolean | null>(null);

  useEffect(() => {
    api
      .checkAuth()
      .then((r) => setAuthed(r.authed))
      .catch(() => setAuthed(false));
  }, []);

  if (authed === null) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Loader2 className="size-8 animate-spin text-forest-800" />
      </div>
    );
  }
  if (!authed) return <Login onLogin={() => setAuthed(true)} />;
  return <Dashboard onLogout={() => setAuthed(false)} />;
}

/* ------------------------------- login ------------------------------- */

function Login({ onLogin }: { onLogin: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.login(password);
      onLogin();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-blush-50 px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm rounded-2xl border border-blush-200 bg-white p-8 shadow-sm"
      >
        <div className="mb-6 flex items-center gap-2">
          <span className="grid size-10 place-items-center rounded-full border-2 border-forest-800 text-forest-800">
            <Leaf className="size-5" strokeWidth={2.2} />
          </span>
          <div className="leading-tight">
            <p className="text-[15px] font-extrabold tracking-wide">
              REAL MILADE
            </p>
            <p className="text-xs text-ink-soft">Admin Panel</p>
          </div>
        </div>
        <label className="mb-1 block text-sm font-semibold text-ink">
          Admin password
        </label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputCls}
          autoFocus
        />
        {error && <p className="mt-2 text-xs text-rose-dark">{error}</p>}
        <button disabled={busy} className={`${btnPrimary} mt-4 w-full justify-center`}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />}
          Sign in
        </button>
        <Link href="/" className="mt-4 block text-center text-xs text-ink-soft hover:text-ink">
          ← Back to store
        </Link>
      </form>
    </div>
  );
}

/* ----------------------------- dashboard ----------------------------- */

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [settings, setSettings] = useState<SiteSettings>({});
  const [loading, setLoading] = useState(true);
  const [apiDown, setApiDown] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [p, o, c, s] = await Promise.all([
        api.adminProducts(),
        api.getOrders(),
        api.getCoupons(),
        api.getSettings(),
      ]);
      setProducts(p);
      setOrders(o);
      setCoupons(c);
      setSettings(s);
      setApiDown(false);
    } catch (e) {
      if (e instanceof Error && e.message === "Unauthorized") onLogout();
      else setApiDown(true);
    } finally {
      setLoading(false);
    }
  }, [onLogout]);

  useEffect(() => {
    reload();
  }, [reload]);

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "products", label: "Products" },
    { id: "orders", label: `Orders${orders.length ? ` (${orders.length})` : ""}` },
    { id: "coupons", label: "Coupons" },
    { id: "content", label: "Site Content" },
    { id: "account", label: "Account" },
  ];

  return (
    <div className="min-h-screen bg-blush-50">
      <header className="sticky top-0 z-40 border-b border-blush-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-full border-2 border-forest-800 text-forest-800">
              <Leaf className="size-4" strokeWidth={2.2} />
            </span>
            <span className="hidden text-sm font-extrabold tracking-wide sm:block">
              REAL MILADE — ADMIN
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/" target="_blank" className={btnGhost}>
              <ShoppingBag className="size-4" />
              <span className="hidden sm:inline">View store</span>
            </Link>
            <button
              onClick={() => reload()}
              className={btnGhost}
              title="Refresh data"
            >
              <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={async () => {
                await api.logout().catch(() => {});
                onLogout();
              }}
              className={btnGhost}
            >
              <LogOut className="size-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                tab === t.id
                  ? "bg-forest-800 text-white"
                  : "text-ink hover:bg-blush-100"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {apiDown && (
          <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Can&apos;t reach the API. In dev, start it with{" "}
            <code className="font-semibold">php -S 127.0.0.1:8000 -t public</code>{" "}
            and run <code className="font-semibold">/api/install.php</code> once.
          </div>
        )}
        {tab === "overview" && <Overview products={products} orders={orders} />}
        {tab === "products" && (
          <ProductsTab products={products} reload={reload} />
        )}
        {tab === "orders" && <OrdersTab orders={orders} reload={reload} />}
        {tab === "coupons" && (
          <CouponsTab coupons={coupons} reload={reload} />
        )}
        {tab === "content" && (
          <ContentTab settings={settings} reload={reload} />
        )}
        {tab === "account" && <AccountTab />}
      </main>
    </div>
  );
}

/* ------------------------------ overview ------------------------------ */

function Overview({ products, orders }: { products: Product[]; orders: Order[] }) {
  const revenueOrders = orders.filter((o) =>
    ["paid", "confirmed", "shipped", "delivered"].includes(o.status)
  );
  const revenue = revenueOrders.reduce((n, o) => n + o.total, 0);
  const pending = orders.filter((o) => o.status === "pending").length;
  const profit = revenueOrders.reduce(
    (n, o) => n + o.items.reduce((m, i) => m + (i.price - (i.cost ?? 0)) * i.qty, 0),
    0
  );
  const lowStock = products.filter((p) => (p.stockQty ?? -1) >= 0 && (p.stockQty ?? -1) <= 5);

  const cards = [
    { label: "Products", value: String(products.length) },
    { label: "Orders", value: String(orders.length) },
    { label: "Pending orders", value: String(pending) },
    { label: "Revenue", value: formatNaira(revenue) },
    { label: "Gross profit", value: formatNaira(profit) },
    { label: "Low stock (≤5)", value: String(lowStock.length) },
  ];

  return (
    <div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c) => (
          <div
            key={c.label}
            className="rounded-2xl border border-blush-200 bg-white p-5"
          >
            <p className="text-sm text-ink-soft">{c.label}</p>
            <p className="mt-1 text-2xl font-extrabold text-ink">{c.value}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-8 mb-3 text-lg font-bold text-ink">Recent orders</h2>
      <div className="overflow-x-auto rounded-2xl border border-blush-200 bg-white">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead>
            <tr className="border-b border-blush-200 text-xs tracking-wide text-ink-soft uppercase">
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Channel</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.slice(0, 5).map((o) => (
              <tr key={o.id} className="border-b border-blush-100 last:border-0">
                <td className="px-4 py-3 font-mono text-xs">{o.reference}</td>
                <td className="px-4 py-3">{o.customerName || o.email || "—"}</td>
                <td className="px-4 py-3 font-semibold">{formatNaira(o.total)}</td>
                <td className="px-4 py-3 capitalize">{o.channel}</td>
                <td className="px-4 py-3">
                  <StatusPill status={o.status} />
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-ink-soft">
                  No orders yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const colors: Record<string, string> = {
    pending: "bg-amber-100 text-amber-800",
    paid: "bg-sky-100 text-sky-800",
    confirmed: "bg-forest-100 text-forest-800",
    shipped: "bg-violet-100 text-violet-800",
    delivered: "bg-forest-800 text-white",
    cancelled: "bg-rose-soft text-rose-dark",
  };
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ${colors[status] ?? "bg-gray-100"}`}
    >
      {status}
    </span>
  );
}

/* ------------------------------ products ------------------------------ */

const EMPTY_PRODUCT: Partial<Product> = {
  name: "",
  description: "",
  price: 0,
  oldPrice: null,
  saveLabel: "",
  rating: 5,
  reviews: 0,
  image: "",
  badge: "",
  category: "",
  active: true,
  stockQty: -1,
  costPrice: 0,
  colors: [],
};

function ProductsTab({
  products,
  reload,
}: {
  products: Product[];
  reload: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [error, setError] = useState("");

  const del = async (p: Product) => {
    if (!confirm(`Delete "${p.name}"?`)) return;
    await api.deleteProduct(p.id);
    reload();
  };

  const toggle = async (p: Product) => {
    await api.updateProduct(p.id, { active: !p.active });
    reload();
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold text-ink">Products ({products.length})</h2>
        <button className={btnPrimary} onClick={() => setEditing({ ...EMPTY_PRODUCT })}>
          <Plus className="size-4" /> Add product
        </button>
      </div>
      {error && <p className="mb-3 text-sm text-rose-dark">{error}</p>}

      <div className="overflow-x-auto rounded-2xl border border-blush-200 bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-blush-200 text-xs tracking-wide text-ink-soft uppercase">
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Active</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="border-b border-blush-100 last:border-0">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.image}
                      alt=""
                      className="size-11 rounded-lg object-cover"
                    />
                    <div>
                      <p className="font-semibold text-ink">{p.name}</p>
                      <p className="max-w-52 truncate text-xs text-ink-soft">
                        {p.description}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 font-semibold">
                  {formatNaira(p.price)}
                  {p.oldPrice ? (
                    <span className="ml-1.5 text-xs font-normal text-ink-soft line-through">
                      {formatNaira(p.oldPrice)}
                    </span>
                  ) : null}
                </td>
                <td className="px-4 py-3">{p.category || "—"}</td>
                <td className="px-4 py-3">
                  <button
                    onClick={async () => {
                      await api.updateProduct(p.id, { outOfStock: !p.outOfStock });
                      reload();
                    }}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${p.outOfStock ? "bg-rose-soft text-rose-dark" : "bg-forest-100 text-forest-800"}`}
                    title="Click to toggle out-of-stock"
                  >
                    {p.outOfStock ? "Out" : "In stock"}
                  </button>
                  <span className="ml-2 text-xs text-ink-soft">
                    {(p.stockQty ?? -1) >= 0 ? `${p.stockQty} left` : "∞"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => toggle(p)}
                    className={`relative h-6 w-11 rounded-full transition-colors ${
                      p.active ? "bg-forest-700" : "bg-ink/20"
                    }`}
                    title={p.active ? "Visible in store" : "Hidden"}
                  >
                    <span
                      className={`absolute top-0.5 size-5 rounded-full bg-white transition-all ${
                        p.active ? "left-[22px]" : "left-0.5"
                      }`}
                    />
                  </button>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button
                      onClick={() => setEditing(p)}
                      className="grid size-8 place-items-center rounded-lg text-ink hover:bg-blush-100"
                      title="Edit"
                    >
                      <Pencil className="size-4" />
                    </button>
                    <button
                      onClick={() => del(p)}
                      className="grid size-8 place-items-center rounded-lg text-rose-dark hover:bg-rose-soft"
                      title="Delete"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <ProductForm
          product={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await reload();
          }}
          onError={setError}
        />
      )}
    </div>
  );
}

function ProductForm({
  product,
  onClose,
  onSaved,
  onError,
}: {
  product: Partial<Product>;
  onClose: () => void;
  onSaved: () => void;
  onError: (m: string) => void;
}) {
  const [form, setForm] = useState(product);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const isNew = !product.id;
  const set = (k: keyof Product, v: unknown) =>
    setForm((f) => ({ ...f, [k]: v }));

  const upload = async (file: File) => {
    setBusy(true);
    try {
      const { path } = await api.uploadImage(file);
      set("image", path);
    } catch (e) {
      onError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      if (isNew) await api.createProduct(form);
      else await api.updateProduct(product.id!, form);
      onSaved();
    } catch (e) {
      onError(e instanceof Error ? e.message : "Save failed");
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/40 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-ink">
            {isNew ? "Add product" : `Edit — ${product.name}`}
          </h3>
          <button onClick={onClose} className="grid size-8 place-items-center rounded-full hover:bg-blush-100">
            <X className="size-5" />
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Name *</span>
            <input className={inputCls} value={form.name ?? ""} onChange={(e) => set("name", e.target.value)} />
          </label>
          <label className="sm:col-span-2">
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Description</span>
            <textarea className={`${inputCls} min-h-16`} value={form.description ?? ""} onChange={(e) => set("description", e.target.value)} />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Price (₦) *</span>
            <input type="number" className={inputCls} value={form.price ?? 0} onChange={(e) => set("price", Number(e.target.value))} />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Old price (₦, optional)</span>
            <input type="number" className={inputCls} value={form.oldPrice ?? ""} onChange={(e) => set("oldPrice", e.target.value === "" ? null : Number(e.target.value))} />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Save label (e.g. Save 9%)</span>
            <input className={inputCls} value={form.saveLabel ?? ""} onChange={(e) => set("saveLabel", e.target.value)} />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Badge (e.g. Bestseller)</span>
            <input className={inputCls} value={form.badge ?? ""} onChange={(e) => set("badge", e.target.value)} />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Category</span>
            <input className={inputCls} value={form.category ?? ""} onChange={(e) => set("category", e.target.value)} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="mb-1 block text-xs font-semibold text-ink-soft">Rating</span>
              <input type="number" step="0.1" min="0" max="5" className={inputCls} value={form.rating ?? 0} onChange={(e) => set("rating", Number(e.target.value))} />
            </label>
            <label>
              <span className="mb-1 block text-xs font-semibold text-ink-soft">Reviews</span>
              <input type="number" className={inputCls} value={form.reviews ?? 0} onChange={(e) => set("reviews", Number(e.target.value))} />
            </label>
          </div>
          <label>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Stock qty (-1 = unlimited)</span>
            <input type="number" min="-1" className={inputCls} value={form.stockQty ?? -1} onChange={(e) => set("stockQty", Number(e.target.value))} />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Cost price ₦ (for profit)</span>
            <input type="number" min="0" className={inputCls} value={form.costPrice ?? 0} onChange={(e) => set("costPrice", Number(e.target.value))} />
          </label>
          <div className="sm:col-span-2">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-soft">Color swatches</span>
              <button
                type="button"
                onClick={() => set("colors", [...(form.colors ?? []), { name: "", hex: "#f6d7e0" }])}
                className="text-xs font-semibold text-forest-800 hover:underline"
              >
                + Add color
              </button>
            </div>
            <div className="space-y-2">
              {(form.colors ?? []).map((c, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="color"
                    value={c.hex}
                    onChange={(e) => set("colors", (form.colors ?? []).map((x, j) => (j === i ? { ...x, hex: e.target.value } : x)))}
                    className="h-9 w-12 shrink-0 cursor-pointer rounded-lg border border-blush-200"
                  />
                  <input
                    className={inputCls}
                    placeholder="Color name (e.g. Pink)"
                    value={c.name}
                    onChange={(e) => set("colors", (form.colors ?? []).map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                  />
                  <button
                    type="button"
                    onClick={() => set("colors", (form.colors ?? []).filter((_, j) => j !== i))}
                    className="grid size-8 shrink-0 place-items-center rounded-lg text-rose-dark hover:bg-rose-soft"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2">
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Image</span>
            <div className="flex items-center gap-3">
              {form.image ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={form.image} alt="" className="size-14 rounded-lg object-cover" />
              ) : (
                <span className="grid size-14 place-items-center rounded-lg bg-blush-100 text-ink-soft">
                  <Upload className="size-5" />
                </span>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
              />
              <button type="button" onClick={() => fileRef.current?.click()} className={btnGhost} disabled={busy}>
                <Upload className="size-4" /> Upload
              </button>
              <input
                className={`${inputCls} flex-1`}
                placeholder="/uploads/… or https://…"
                value={form.image ?? ""}
                onChange={(e) => set("image", e.target.value)}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 sm:col-span-2">
            <input
              type="checkbox"
              checked={form.active ?? true}
              onChange={(e) => set("active", e.target.checked)}
              className="size-4 accent-forest-800"
            />
            <span className="text-sm font-medium text-ink">Visible in store</span>
          </label>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onClose} className={btnGhost}>Cancel</button>
          <button onClick={save} disabled={busy} className={btnPrimary}>
            {busy && <Loader2 className="size-4 animate-spin" />}
            {isNew ? "Create product" : "Save changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- orders ------------------------------- */

function OrdersTab({ orders, reload }: { orders: Order[]; reload: () => Promise<void> }) {
  const [filter, setFilter] = useState("all");
  const visible = filter === "all" ? orders : orders.filter((o) => o.status === filter);

  const exportCsv = () => {
    const rows = [
      ["reference", "date", "name", "email", "phone", "address", "state", "items", "subtotal", "discount", "coupon", "delivery_fee", "total", "channel", "status"],
      ...orders.map((o) => [
        o.reference, o.createdAt, o.customerName, o.email, o.phone,
        o.address, o.state,
        o.items.map((i) => `${i.qty}x ${i.name}`).join(" | "),
        o.subtotal, o.discount, o.coupon, o.deliveryFee, o.total,
        o.channel, o.status,
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-ink">Orders ({orders.length})</h2>
        <div className="flex items-center gap-2">
          <select className={inputCls + " w-36 sm:w-44"} value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s} className="capitalize">{s}</option>
            ))}
          </select>
          <button onClick={exportCsv} className={btnGhost} disabled={!orders.length}>
            Export CSV
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {visible.map((o) => (
          <div key={o.id} className="rounded-2xl border border-blush-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs text-ink-soft">{o.reference}</p>
                <p className="mt-1 font-semibold text-ink">
                  {o.customerName || "—"}{" "}
                  <span className="font-normal text-ink-soft">
                    {o.email} {o.phone && `· ${o.phone}`}
                  </span>
                </p>
                {(o.address || o.state) && (
                  <p className="mt-0.5 text-xs text-ink-soft">
                    Deliver to: {o.address}{o.state ? `, ${o.state}` : ""}
                  </p>
                )}
                <ul className="mt-1.5 text-sm text-ink-soft">
                  {o.items.map((i, idx) => (
                    <li key={idx}>
                      {i.qty}× {i.name}{i.color ? ` (${i.color})` : ""} — {formatNaira(i.price * i.qty)}
                    </li>
                  ))}
                </ul>
                {o.phone && (
                  <a
                    href={`https://wa.me/${o.phone.replace(/\D/g, "").replace(/^0/, "234")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-block text-xs font-semibold text-forest-700 hover:underline"
                  >
                    Message customer on WhatsApp →
                  </a>
                )}
              </div>
              <div className="text-right">
                <p className="text-lg font-extrabold text-ink">{formatNaira(o.total)}</p>
                {o.discount > 0 && (
                  <p className="text-xs font-semibold text-forest-700">
                    {o.coupon} −{formatNaira(o.discount)}
                  </p>
                )}
                {o.deliveryFee > 0 && (
                  <p className="text-xs text-ink-soft">
                    +{formatNaira(o.deliveryFee)} delivery
                  </p>
                )}
                <p className="text-xs text-ink-soft capitalize">{o.channel} · {o.createdAt}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-blush-100 pt-3">
              <StatusPill status={o.status} />
              <div className="flex items-center gap-2">
                <select
                  value={o.status}
                  onChange={async (e) => {
                    await api.setOrderStatus(o.id, e.target.value);
                    reload();
                  }}
                  className={`${inputCls} w-36 capitalize`}
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s} className="capitalize">{s}</option>
                  ))}
                </select>
                <button
                  onClick={async () => {
                    if (confirm(`Delete order ${o.reference}?`)) {
                      await api.deleteOrder(o.id);
                      reload();
                    }
                  }}
                  className="grid size-9 place-items-center rounded-lg text-rose-dark hover:bg-rose-soft"
                  title="Delete order"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
        {visible.length === 0 && (
          <p className="rounded-2xl border border-blush-200 bg-white px-4 py-10 text-center text-sm text-ink-soft">
            No orders{filter !== "all" ? ` with status "${filter}"` : ""} yet.
          </p>
        )}
      </div>
    </div>
  );
}

/* ------------------------------- content ------------------------------ */

function ContentTab({ settings, reload }: { settings: SiteSettings; reload: () => Promise<void> }) {
  const [offer, setOffer] = useState(settings.offer ?? FALLBACK_SETTINGS.offer);
  const [slides, setSlides] = useState(settings.hero_slides ?? FALLBACK_SETTINGS.hero_slides);
  const [cats, setCats] = useState(settings.categories ?? FALLBACK_SETTINGS.categories);
  const [contact, setContact] = useState(settings.contact ?? FALLBACK_SETTINGS.contact);
  const [delivery, setDelivery] = useState(settings.delivery ?? FALLBACK_SETTINGS.delivery);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRefs = useRef<Record<number, HTMLInputElement | null>>({});

  useEffect(() => {
    setOffer(settings.offer ?? FALLBACK_SETTINGS.offer);
    setSlides(settings.hero_slides ?? FALLBACK_SETTINGS.hero_slides);
    setCats(settings.categories ?? FALLBACK_SETTINGS.categories);
    setContact(settings.contact ?? FALLBACK_SETTINGS.contact);
    setDelivery(settings.delivery ?? FALLBACK_SETTINGS.delivery);
  }, [settings]);

  const save = async () => {
    setBusy(true);
    setMsg("");
    try {
      await api.saveSettings({
        offer,
        hero_slides: slides.filter((s) => s.title.trim()),
        categories: cats.filter((c) => c.label.trim()),
        contact,
        delivery,
      });
      setMsg("Saved — changes are live in the store.");
      await reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  };

  const uploadSlideImage = async (i: number, file: File) => {
    const { path } = await api.uploadImage(file);
    setSlides((s) => s.map((sl, j) => (j === i ? { ...sl, image: path } : sl)));
  };

  return (
    <div className="space-y-8">
      {/* offer banner */}
      <section className="rounded-2xl border border-blush-200 bg-white p-5">
        <h2 className="mb-4 text-lg font-bold text-ink">Offer banner</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-2 sm:col-span-2">
            <input type="checkbox" checked={offer.enabled} onChange={(e) => setOffer({ ...offer, enabled: e.target.checked })} className="size-4 accent-forest-800" />
            <span className="text-sm font-medium text-ink">Show offer banner</span>
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Title</span>
            <input className={inputCls} value={offer.title} onChange={(e) => setOffer({ ...offer, title: e.target.value })} />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Promo code</span>
            <input className={inputCls} value={offer.code} onChange={(e) => setOffer({ ...offer, code: e.target.value })} />
          </label>
          <label className="sm:col-span-2">
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Text</span>
            <input className={inputCls} value={offer.text} onChange={(e) => setOffer({ ...offer, text: e.target.value })} />
          </label>
        </div>
      </section>

      {/* hero slides */}
      <section className="rounded-2xl border border-blush-200 bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink">Hero slides</h2>
          <button className={btnGhost} onClick={() => setSlides([...slides, { badge: "", title: "", text: "", image: "" }])}>
            <Plus className="size-4" /> Add slide
          </button>
        </div>
        <div className="space-y-4">
          {slides.map((sl, i) => (
            <div key={i} className="rounded-xl border border-blush-100 p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label>
                  <span className="mb-1 block text-xs font-semibold text-ink-soft">Badge</span>
                  <input className={inputCls} value={sl.badge} onChange={(e) => setSlides(slides.map((s, j) => (j === i ? { ...s, badge: e.target.value } : s)))} />
                </label>
                <label>
                  <span className="mb-1 block text-xs font-semibold text-ink-soft">Title</span>
                  <input className={inputCls} value={sl.title} onChange={(e) => setSlides(slides.map((s, j) => (j === i ? { ...s, title: e.target.value } : s)))} />
                </label>
                <label className="sm:col-span-2">
                  <span className="mb-1 block text-xs font-semibold text-ink-soft">Text</span>
                  <textarea className={`${inputCls} min-h-14`} value={sl.text} onChange={(e) => setSlides(slides.map((s, j) => (j === i ? { ...s, text: e.target.value } : s)))} />
                </label>
                <div className="flex items-center gap-3 sm:col-span-2">
                  {sl.image && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={sl.image} alt="" className="h-12 w-20 rounded-lg object-cover" />
                  )}
                  <input
                    ref={(el) => { fileRefs.current[i] = el; }}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && uploadSlideImage(i, e.target.files[0])}
                  />
                  <button type="button" onClick={() => fileRefs.current[i]?.click()} className={btnGhost}>
                    <Upload className="size-4" /> Image
                  </button>
                  <input className={`${inputCls} flex-1`} value={sl.image} onChange={(e) => setSlides(slides.map((s, j) => (j === i ? { ...s, image: e.target.value } : s)))} placeholder="/images/… or /uploads/…" />
                  <button onClick={() => setSlides(slides.filter((_, j) => j !== i))} className="grid size-9 place-items-center rounded-lg text-rose-dark hover:bg-rose-soft" title="Remove slide">
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* categories */}
      <section className="rounded-2xl border border-blush-200 bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink">Categories</h2>
          <button className={btnGhost} onClick={() => setCats([...cats, { label: "", icon: "Leaf" }])}>
            <Plus className="size-4" /> Add category
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {cats.map((c, i) => {
            const Icon = CATEGORY_ICONS[c.icon] ?? Leaf;
            return (
              <div key={i} className="flex items-center gap-2 rounded-xl border border-blush-100 p-3">
                <Icon className="size-6 shrink-0 text-forest-800" />
                <input className={inputCls} placeholder="Label" value={c.label} onChange={(e) => setCats(cats.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                <select className={`${inputCls} w-32`} value={c.icon} onChange={(e) => setCats(cats.map((x, j) => (j === i ? { ...x, icon: e.target.value } : x)))}>
                  {Object.keys(CATEGORY_ICONS).map((k) => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>
                <button onClick={() => setCats(cats.filter((_, j) => j !== i))} className="grid size-9 shrink-0 place-items-center rounded-lg text-rose-dark hover:bg-rose-soft">
                  <Trash2 className="size-4" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* contact */}
      <section className="rounded-2xl border border-blush-200 bg-white p-5">
        <h2 className="mb-4 text-lg font-bold text-ink">Contact</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">WhatsApp number (international format, e.g. 2349060193257)</span>
            <input className={inputCls} value={contact.whatsapp} onChange={(e) => setContact({ ...contact, whatsapp: e.target.value })} />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Instagram handle</span>
            <input className={inputCls} value={contact.instagram} onChange={(e) => setContact({ ...contact, instagram: e.target.value })} />
          </label>
          <label className="sm:col-span-2">
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Phone numbers (display)</span>
            <input className={inputCls} value={contact.phones} onChange={(e) => setContact({ ...contact, phones: e.target.value })} />
          </label>
          <label className="sm:col-span-2">
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Footer tagline</span>
            <textarea className={`${inputCls} min-h-14`} value={contact.tagline} onChange={(e) => setContact({ ...contact, tagline: e.target.value })} />
          </label>
        </div>
      </section>

      {/* delivery */}
      <section className="rounded-2xl border border-blush-200 bg-white p-5">
        <h2 className="mb-4 text-lg font-bold text-ink">Delivery</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Flat delivery fee (₦, 0 = free)</span>
            <input type="number" min="0" className={inputCls} value={delivery.fee} onChange={(e) => setDelivery({ ...delivery, fee: Number(e.target.value) })} />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Note shown to customers</span>
            <input className={inputCls} value={delivery.note} onChange={(e) => setDelivery({ ...delivery, note: e.target.value })} />
          </label>
        </div>
      </section>

      <div className="sticky bottom-4 flex items-center gap-3">
        <button onClick={save} disabled={busy} className={btnPrimary}>
          {busy && <Loader2 className="size-4 animate-spin" />}
          Save all changes
        </button>
        {msg && <span className="text-sm font-medium text-forest-800">{msg}</span>}
      </div>
    </div>
  );
}

/* ------------------------------- account ------------------------------ */

function AccountTab() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next !== confirm) {
      setMsg("New passwords don't match");
      return;
    }
    setBusy(true);
    setMsg("");
    try {
      await api.changePassword(current, next);
      setMsg("Password changed.");
      setCurrent(""); setNext(""); setConfirm("");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="max-w-sm rounded-2xl border border-blush-200 bg-white p-6">
      <h2 className="mb-4 text-lg font-bold text-ink">Change admin password</h2>
      <div className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink-soft">Current password</span>
          <input type="password" className={inputCls} value={current} onChange={(e) => setCurrent(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink-soft">New password (min 8 chars)</span>
          <input type="password" className={inputCls} value={next} onChange={(e) => setNext(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink-soft">Confirm new password</span>
          <input type="password" className={inputCls} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </label>
      </div>
      {msg && <p className="mt-3 text-sm text-ink-soft">{msg}</p>}
      <button disabled={busy} className={`${btnPrimary} mt-4`}>
        {busy && <Loader2 className="size-4 animate-spin" />}
        Update password
      </button>
    </form>
  );
}

/* ------------------------------- coupons ------------------------------ */

const EMPTY_COUPON: Partial<Coupon> = {
  code: "",
  type: "percent",
  value: 10,
  minOrder: 0,
  usageLimit: null,
  expiresAt: null,
  active: true,
};

function CouponsTab({ coupons, reload }: { coupons: Coupon[]; reload: () => Promise<void> }) {
  const [editing, setEditing] = useState<Partial<Coupon> | null>(null);
  const [error, setError] = useState("");

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold text-ink">Coupons ({coupons.length})</h2>
        <button className={btnPrimary} onClick={() => setEditing({ ...EMPTY_COUPON })}>
          <Plus className="size-4" /> Add coupon
        </button>
      </div>
      {error && <p className="mb-3 text-sm text-rose-dark">{error}</p>}

      <div className="overflow-x-auto rounded-2xl border border-blush-200 bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-blush-200 text-xs tracking-wide text-ink-soft uppercase">
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Discount</th>
              <th className="px-4 py-3">Min order</th>
              <th className="px-4 py-3">Used / Limit</th>
              <th className="px-4 py-3">Expires</th>
              <th className="px-4 py-3">Active</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {coupons.map((c) => (
              <tr key={c.id} className="border-b border-blush-100 last:border-0">
                <td className="px-4 py-3">
                  <span className="rounded-md bg-rose-soft px-2.5 py-1 font-mono text-xs font-bold text-rose-dark">
                    {c.code}
                  </span>
                </td>
                <td className="px-4 py-3 font-semibold">
                  {c.type === "percent" ? `${c.value}% off` : `${formatNaira(c.value)} off`}
                </td>
                <td className="px-4 py-3">{c.minOrder ? formatNaira(c.minOrder) : "—"}</td>
                <td className="px-4 py-3">
                  {c.usedCount} / {c.usageLimit ?? "∞"}
                </td>
                <td className="px-4 py-3">{c.expiresAt ?? "Never"}</td>
                <td className="px-4 py-3">
                  <button
                    onClick={async () => {
                      await api.updateCoupon(c.id, { active: !c.active });
                      reload();
                    }}
                    className={`relative h-6 w-11 rounded-full transition-colors ${c.active ? "bg-forest-700" : "bg-ink/20"}`}
                  >
                    <span className={`absolute top-0.5 size-5 rounded-full bg-white transition-all ${c.active ? "left-[22px]" : "left-0.5"}`} />
                  </button>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button onClick={() => setEditing(c)} className="grid size-8 place-items-center rounded-lg text-ink hover:bg-blush-100" title="Edit">
                      <Pencil className="size-4" />
                    </button>
                    <button
                      onClick={async () => {
                        if (confirm(`Delete coupon ${c.code}?`)) {
                          await api.deleteCoupon(c.id);
                          reload();
                        }
                      }}
                      className="grid size-8 place-items-center rounded-lg text-rose-dark hover:bg-rose-soft"
                      title="Delete"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {coupons.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-ink-soft">
                  No coupons yet — create one (e.g. FIRST10 for 10% off).
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <CouponForm
          coupon={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await reload();
          }}
          onError={setError}
        />
      )}
    </div>
  );
}

function CouponForm({
  coupon,
  onClose,
  onSaved,
  onError,
}: {
  coupon: Partial<Coupon>;
  onClose: () => void;
  onSaved: () => void;
  onError: (m: string) => void;
}) {
  const [form, setForm] = useState(coupon);
  const [busy, setBusy] = useState(false);
  const isNew = !coupon.id;
  const set = (k: keyof Coupon, v: unknown) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    setBusy(true);
    try {
      if (isNew) await api.createCoupon(form);
      else await api.updateCoupon(coupon.id!, form);
      onSaved();
    } catch (e) {
      onError(e instanceof Error ? e.message : "Save failed");
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-ink">
            {isNew ? "Add coupon" : `Edit — ${coupon.code}`}
          </h3>
          <button onClick={onClose} className="grid size-8 place-items-center rounded-full hover:bg-blush-100">
            <X className="size-5" />
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Code *</span>
            <input
              className={`${inputCls} uppercase`}
              value={form.code ?? ""}
              disabled={!isNew}
              onChange={(e) => set("code", e.target.value.toUpperCase())}
              placeholder="e.g. FIRST10"
            />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Type</span>
            <select className={inputCls} value={form.type ?? "percent"} onChange={(e) => set("type", e.target.value)}>
              <option value="percent">Percent (%)</option>
              <option value="fixed">Fixed amount (₦)</option>
            </select>
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">
              Value * ({form.type === "fixed" ? "₦" : "%"})
            </span>
            <input type="number" min="1" className={inputCls} value={form.value ?? 0} onChange={(e) => set("value", Number(e.target.value))} />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Min. order (₦, 0 = none)</span>
            <input type="number" min="0" className={inputCls} value={form.minOrder ?? 0} onChange={(e) => set("minOrder", Number(e.target.value))} />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Usage limit (blank = unlimited)</span>
            <input type="number" min="1" className={inputCls} value={form.usageLimit ?? ""} onChange={(e) => set("usageLimit", e.target.value === "" ? null : Number(e.target.value))} />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">Expiry date (blank = never)</span>
            <input type="date" className={inputCls} value={form.expiresAt ?? ""} onChange={(e) => set("expiresAt", e.target.value || null)} />
          </label>
          <label className="flex items-center gap-2 self-end pb-1">
            <input type="checkbox" checked={form.active ?? true} onChange={(e) => set("active", e.target.checked)} className="size-4 accent-forest-800" />
            <span className="text-sm font-medium text-ink">Active</span>
          </label>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onClose} className={btnGhost}>Cancel</button>
          <button onClick={save} disabled={busy} className={btnPrimary}>
            {busy && <Loader2 className="size-4 animate-spin" />}
            {isNew ? "Create coupon" : "Save changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

