"use client";

import { AtSign, Leaf, Phone } from "lucide-react";
import WhatsAppIcon from "./WhatsAppIcon";
import { FALLBACK_SETTINGS, waLink } from "@/lib/products";
import { useShop } from "./ShopContext";

export default function Footer() {
  const { settings } = useShop();
  const contact = settings.contact ?? FALLBACK_SETTINGS.contact;

  return (
    <footer id="contact" className="scroll-mt-24 bg-forest-950 text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-3 sm:px-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid size-10 place-items-center rounded-full border-2 border-white text-white">
              <Leaf className="size-5" strokeWidth={2.2} />
            </span>
            <span className="leading-tight">
              <span className="block text-[15px] font-extrabold tracking-wide">
                REAL MILADE
              </span>
              <span className="block text-[15px] font-extrabold tracking-wide">
                BEAUTY
              </span>
            </span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/70">
            {contact.tagline}
          </p>
        </div>

        <div>
          <h3 className="text-sm font-bold tracking-widest text-white/90 uppercase">
            Quick Links
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-white/70">
            {[
              ["Home", "#home"],
              ["Shop", "#shop"],
              ["Skin Solutions", "#solutions"],
              ["Track Order", "/track/"],
              ["Delivery Policy", "/delivery/"],
              ["Refund Policy", "/refund/"],
              ["Privacy Policy", "/privacy/"],
            ].map(([label, href]) => (
              <li key={href}>
                <a href={href} className="transition-colors hover:text-white">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-bold tracking-widest text-white/90 uppercase">
            Contact Us
          </h3>
          <ul className="mt-4 space-y-3 text-sm text-white/70">
            <li className="flex items-center gap-2.5">
              <Phone className="size-4 text-white/50" />
              {contact.phones}
            </li>
            <li>
              <a
                href={waLink(contact)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 transition-colors hover:text-white"
              >
                <WhatsAppIcon className="size-4 text-white/50" />
                Chat on WhatsApp
              </a>
            </li>
            <li className="flex items-center gap-2.5">
              <AtSign className="size-4 text-white/50" />
              {contact.instagram}
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-white/50">
        &copy; {new Date().getFullYear()} Real Milade Beauty. All rights
        reserved.
      </div>
    </footer>
  );
}
