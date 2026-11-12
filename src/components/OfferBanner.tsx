"use client";

import { Gift, Leaf, MoveRight } from "lucide-react";
import { useShop } from "./ShopContext";

export default function OfferBanner() {
  const { settings } = useShop();
  const offer = settings.offer;
  if (!offer?.enabled) return null;

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      <div className="relative flex flex-col items-center justify-between gap-4 overflow-hidden rounded-2xl border border-blush-200 bg-blush-100 px-6 py-5 sm:flex-row sm:gap-6">
        <Leaf className="absolute -left-3 top-1/2 size-16 -translate-y-1/2 -rotate-45 text-forest-700/20" />
        <Leaf className="absolute -right-3 top-1/2 size-16 -translate-y-1/2 rotate-[135deg] text-forest-700/20" />

        <div className="relative flex items-center gap-4">
          <Gift className="size-9 text-rose-accent" strokeWidth={1.8} />
          <p className="text-center sm:text-left">
            <span className="block text-lg font-bold text-ink">
              {offer.title}
            </span>
            <span className="block text-sm text-ink-soft">{offer.text}</span>
          </p>
        </div>

        {offer.code && (
          <div className="relative flex items-center gap-3 text-sm text-ink-soft">
            Use code:
            <span className="rounded-lg bg-rose-accent px-4 py-1.5 text-sm font-bold tracking-widest text-white">
              {offer.code}
            </span>
          </div>
        )}

        <a
          href="#shop"
          className="relative inline-flex items-center gap-2 rounded-full bg-forest-800 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-forest-900"
        >
          Shop Now <MoveRight className="size-4" />
        </a>
      </div>
    </div>
  );
}
