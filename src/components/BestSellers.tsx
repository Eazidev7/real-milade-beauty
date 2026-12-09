"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Minus,
  MoveRight,
  Plus,
  ShoppingCart,
  Star,
  X,
} from "lucide-react";
import { formatNaira, type Product } from "@/lib/products";
import { useShop } from "./ShopContext";

export default function BestSellers() {
  const { products, addItem, searchQuery } = useShop();
  const [quickView, setQuickView] = useState<Product | null>(null);
  // per-card quantity, so customers can add several at once from the grid
  const [qtys, setQtys] = useState<Record<string, number>>({});
  const q = searchQuery.trim().toLowerCase();
  const visible = q
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      )
    : products;

  return (
    <section id="shop" className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-12 sm:px-6">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Our Best Sellers
          </h2>
          <span className="mt-2 block h-1 w-16 rounded-full bg-forest-800" />
        </div>
        <a
          href="#shop"
          className="hidden items-center gap-1.5 text-sm font-semibold text-ink transition-colors hover:text-forest-700 sm:inline-flex"
        >
          View All Products <MoveRight className="size-4" />
        </a>
      </div>

      {visible.length === 0 ? (
        <p className="mt-10 text-center text-ink-soft">
          No products match &ldquo;{searchQuery}&rdquo;.
        </p>
      ) : (
        <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {visible.map((p) => (
            <article
              key={p.id}
              className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-blush-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:shadow-lg"
              onClick={() => setQuickView(p)}
            >
              <div className="relative aspect-[255/175] overflow-hidden bg-blush-100">
                <Image
                  src={p.image}
                  alt={p.name}
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                  sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                />
              </div>
              <div className="flex flex-1 flex-col p-4">
                <h3 className="text-[15px] font-bold text-ink">{p.name}</h3>
                <p className="mt-1 text-[13px] leading-snug text-ink-soft">
                  {p.description}
                </p>
                <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="text-lg font-extrabold text-rose-accent">
                    {formatNaira(p.price)}
                  </span>
                  {p.oldPrice && (
                    <>
                      <span className="text-sm text-ink-soft/70 line-through">
                        {formatNaira(p.oldPrice)}
                      </span>
                      <span className="rounded-md bg-rose-soft px-2 py-0.5 text-[11px] font-bold text-rose-dark">
                        {p.saveLabel}
                      </span>
                    </>
                  )}
                </div>
                <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-ink-soft">
                  <Star className="size-4 fill-amber-400 text-amber-400" />
                  <b className="text-ink">{p.rating}</b> ({p.reviews} reviews)
                </p>
                <div className="mt-4 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    aria-label={`Decrease quantity for ${p.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setQtys((s) => ({
                        ...s,
                        [p.id]: Math.max(1, (s[p.id] || 1) - 1),
                      }));
                    }}
                    className="grid size-8 place-items-center rounded-full border border-blush-200 text-ink hover:bg-blush-100"
                  >
                    <Minus className="size-3.5" />
                  </button>
                  <span className="min-w-5 text-center text-sm font-bold">
                    {qtys[p.id] || 1}
                  </span>
                  <button
                    type="button"
                    aria-label={`Increase quantity for ${p.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setQtys((s) => ({
                        ...s,
                        [p.id]: Math.min(10, (s[p.id] || 1) + 1),
                      }));
                    }}
                    className="grid size-8 place-items-center rounded-full border border-blush-200 text-ink hover:bg-blush-100"
                  >
                    <Plus className="size-3.5" />
                  </button>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (p.outOfStock) return;
                    const n = qtys[p.id] || 1;
                    for (let i = 0; i < n; i++) addItem(p.id, p.colors?.[0]?.name);
                    setQtys((s) => ({ ...s, [p.id]: 1 }));
                  }}
                  disabled={p.outOfStock}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest-800 py-3 text-sm font-semibold text-white transition-colors hover:bg-forest-900 disabled:cursor-not-allowed disabled:bg-ink/20"
                >
                  <ShoppingCart className="size-4" />
                  {p.outOfStock
                    ? "Out of Stock"
                    : (qtys[p.id] || 1) > 1
                      ? `Add ${qtys[p.id]} to Cart`
                      : "Add to Cart"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {quickView && (
        <QuickView product={quickView} onClose={() => setQuickView(null)} />
      )}
    </section>
  );
}

function QuickView({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const { addItem, setQty } = useShop();
  const [qty, setLocalQty] = useState(1);
  const [color, setColor] = useState(product.colors?.[0]?.name ?? "");

  const add = () => {
    addItem(product.id, color || undefined);
    if (qty > 1) setQty(`${product.id}|${color}`, qty);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-ink/50 p-4"
      onClick={onClose}
    >
      <div
        className="animate-fade-up w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="grid sm:grid-cols-2">
          <div className="relative aspect-square bg-blush-100">
            <Image
              src={product.image}
              alt={product.name}
              fill
              className="object-cover"
              sizes="(min-width: 640px) 320px, 100vw"
            />
            {product.badge && (
              <span className="absolute top-4 right-4 rounded-lg bg-rose-accent px-3 py-1.5 text-xs font-bold text-white">
                {product.badge}
              </span>
            )}
          </div>
          <div className="relative flex flex-col p-6">
            <button
              aria-label="Close"
              onClick={onClose}
              className="absolute top-4 right-4 grid size-9 place-items-center rounded-full bg-white text-ink shadow-sm hover:bg-blush-100"
            >
              <X className="size-5" />
            </button>
            {product.category && (
              <span className="mb-2 inline-flex w-fit rounded-full bg-sage px-3 py-1 text-xs font-semibold text-forest-800">
                {product.category}
              </span>
            )}
            <h3 className="pr-10 text-2xl font-extrabold text-ink">
              {product.name}
            </h3>
            <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-soft">
              <Star className="size-4 fill-amber-400 text-amber-400" />
              <b className="text-ink">{product.rating}</b> ({product.reviews}{" "}
              reviews)
            </p>
            <p className="mt-4 flex-1 text-sm leading-relaxed text-ink-soft">
              {product.description}
            </p>
            <div className="mt-4 flex flex-wrap items-baseline gap-x-2">
              <span className="text-2xl font-extrabold text-rose-accent">
                {formatNaira(product.price)}
              </span>
              {product.oldPrice && (
                <span className="text-ink-soft/70 line-through">
                  {formatNaira(product.oldPrice)}
                </span>
              )}
            </div>
            {product.colors && product.colors.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold text-ink-soft">
                  Color: <span className="text-ink">{color}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((c) => (
                    <button
                      key={c.name}
                      title={c.name}
                      onClick={() => setColor(c.name)}
                      className={`size-8 rounded-full border-2 transition-all ${
                        color === c.name
                          ? "scale-110 border-forest-800"
                          : "border-ink/15 hover:border-ink/40"
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>
            )}
            <div className="mt-5 flex items-center gap-3">
              <div className="flex items-center gap-3 rounded-full border border-blush-200 px-2 py-1.5">
                <button
                  aria-label="Decrease"
                  onClick={() => setLocalQty((q) => Math.max(1, q - 1))}
                  className="grid size-7 place-items-center rounded-full hover:bg-blush-100"
                >
                  <Minus className="size-4" />
                </button>
                <span className="min-w-5 text-center font-semibold">{qty}</span>
                <button
                  aria-label="Increase"
                  onClick={() => setLocalQty((q) => q + 1)}
                  className="grid size-7 place-items-center rounded-full hover:bg-blush-100"
                >
                  <Plus className="size-4" />
                </button>
              </div>
              <button
                onClick={add}
                disabled={product.outOfStock}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-forest-800 py-3 text-sm font-semibold text-white transition-colors hover:bg-forest-900 disabled:bg-ink/20"
              >
                <ShoppingCart className="size-4" />
                {product.outOfStock ? "Out of Stock" : "Add to Cart"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
