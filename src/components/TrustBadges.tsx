import { CreditCard, Headphones, ShieldCheck, Truck } from "lucide-react";

const ITEMS = [
  { icon: Truck, title: "Fast Delivery", sub: "Across Nigeria" },
  { icon: ShieldCheck, title: "Genuine Products", sub: "100% Original" },
  { icon: CreditCard, title: "Secure Payment", sub: "via Paystack" },
  { icon: Headphones, title: "Customer Support", sub: "Always Here to Help" },
];

export default function TrustBadges() {
  return (
    <section id="about" className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-12 sm:px-6">
      <div className="grid grid-cols-1 gap-4 rounded-2xl bg-sage px-6 py-7 sm:grid-cols-2 lg:grid-cols-4">
        {ITEMS.map(({ icon: Icon, title, sub }) => (
          <div key={title} className="flex items-center gap-4">
            <Icon className="size-9 shrink-0 text-forest-800" strokeWidth={1.6} />
            <div>
              <p className="text-[15px] font-bold text-ink">{title}</p>
              <p className="text-[13px] text-ink-soft">{sub}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
