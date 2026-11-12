"use client";

import {
  Droplet,
  Leaf,
  Package,
  ScanFace,
  Sparkles,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { useShop } from "./ShopContext";
import { FALLBACK_SETTINGS } from "@/lib/products";

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  ScanFace,
  Sparkles,
  Droplet,
  Sun,
  Leaf,
  Package,
};

export default function Categories() {
  const { settings } = useShop();
  const categories = settings.categories?.length
    ? settings.categories
    : FALLBACK_SETTINGS.categories;

  return (
    <section id="solutions" className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {categories.map(({ icon, label }) => {
          const Icon = CATEGORY_ICONS[icon] ?? Leaf;
          return (
            <a
              key={label}
              href="#shop"
              className="flex flex-col items-center gap-2.5 rounded-2xl bg-sage px-4 py-5 transition-colors hover:bg-forest-100"
            >
              <Icon className="size-7 text-forest-800" strokeWidth={1.7} />
              <span className="text-sm font-semibold text-ink">{label}</span>
            </a>
          );
        })}
      </div>
    </section>
  );
}
