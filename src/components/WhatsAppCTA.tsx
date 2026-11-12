"use client";

import { Leaf } from "lucide-react";
import WhatsAppIcon from "./WhatsAppIcon";
import { waLink } from "@/lib/products";
import { useShop } from "./ShopContext";

export default function WhatsAppCTA() {
  const { settings } = useShop();

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="relative flex flex-col items-center justify-between gap-6 overflow-hidden rounded-3xl bg-gradient-to-r from-forest-950 via-forest-900 to-forest-800 px-8 py-10 sm:flex-row sm:px-12">
        <Leaf className="absolute -left-6 -bottom-8 size-40 -rotate-12 text-white/5" />
        <Leaf className="absolute -right-6 -top-8 size-40 rotate-[160deg] text-white/5" />

        <div className="relative flex items-center gap-5 text-center sm:text-left">
          <span className="hidden size-16 shrink-0 place-items-center rounded-full bg-white/10 sm:grid">
            <WhatsAppIcon className="size-8 text-white" />
          </span>
          <div>
            <h2 className="text-2xl font-extrabold text-white">
              Need Help Choosing the Right Product?
            </h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-white/75">
              Chat with our skincare expert on WhatsApp and get a personalized
              recommendation.
            </p>
          </div>
        </div>

        <a
          href={waLink(settings.contact)}
          target="_blank"
          rel="noopener noreferrer"
          className="relative inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-full bg-white px-7 py-3.5 text-[15px] font-semibold text-ink transition-colors hover:bg-blush-100 sm:w-auto"
        >
          <WhatsAppIcon className="size-5 text-forest-700" />
          Chat on WhatsApp
        </a>
      </div>
    </section>
  );
}
