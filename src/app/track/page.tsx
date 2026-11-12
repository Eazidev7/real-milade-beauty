"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Leaf,
  Loader2,
  Package,
  PackageCheck,
  PackageX,
  Search,
  Truck,
} from "lucide-react";
import { api, type TrackResult } from "@/lib/api";
import { formatNaira } from "@/lib/products";

const STEPS = ["pending", "paid", "confirmed", "shipped", "delivered"];
const STEP_ICONS = [Package, CheckCircle2, CheckCircle2, Truck, PackageCheck];

export default function TrackPage() {
  const [reference, setReference] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<TrackResult | null>(null);

  const track = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setOrder(null);
    try {
      setOrder(await api.trackOrder(reference.trim(), email.trim()));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setBusy(false);
    }
  };

  const stepIndex = order ? STEPS.indexOf(order.status) : -1;

  return (
    <div className="min-h-screen bg-blush-50">
      <header className="border-b border-blush-200 bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-full border-2 border-forest-800 text-forest-800">
              <Leaf className="size-4" strokeWidth={2.2} />
            </span>
            <span className="text-sm font-extrabold tracking-wide">
              REAL MILADE BEAUTY
            </span>
          </Link>
          <Link href="/" className="text-sm font-semibold text-ink hover:text-forest-700">
            ← Back to store
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-extrabold text-ink">Track your order</h1>
        <p className="mt-2 text-sm text-ink-soft">
          Enter your order reference and the email you used at checkout. The
          reference was shown after you ordered (e.g. rmb-20261104-xxxxxxxx).
        </p>

        <form onSubmit={track} className="mt-6 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="Order reference"
            required
            className="rounded-full border border-blush-200 bg-white px-4 py-3 text-sm outline-none focus:border-forest-600"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            required
            className="rounded-full border border-blush-200 bg-white px-4 py-3 text-sm outline-none focus:border-forest-600"
          />
          <button
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-forest-800 px-6 py-3 text-sm font-semibold text-white hover:bg-forest-900 disabled:opacity-50"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
            Track
          </button>
        </form>

        {error && (
          <p className="mt-4 rounded-xl border border-rose-soft bg-blush-100 px-4 py-3 text-sm text-rose-dark">
            {error}
          </p>
        )}

        {order && (
          <div className="animate-fade-up mt-8 rounded-2xl border border-blush-200 bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs text-ink-soft">{order.reference}</p>
                <p className="mt-1 text-lg font-bold text-ink">
                  {order.customerName || "Your order"}
                </p>
                <p className="text-sm text-ink-soft">Placed {order.createdAt} · {order.channel}</p>
              </div>
              <p className="text-xl font-extrabold text-ink">{formatNaira(order.total)}</p>
            </div>

            {order.status === "cancelled" ? (
              <div className="mt-6 flex items-center gap-3 rounded-xl bg-rose-soft px-4 py-3 text-rose-dark">
                <PackageX className="size-6" />
                <p className="text-sm font-semibold">This order was cancelled. Contact us on WhatsApp if this looks wrong.</p>
              </div>
            ) : (
              <div className="mt-8">
                <div className="flex items-center justify-between">
                  {STEPS.map((step, i) => {
                    const Icon = STEP_ICONS[i];
                    const done = i <= stepIndex;
                    return (
                      <div key={step} className="flex flex-1 flex-col items-center gap-2">
                        <div className="flex w-full items-center">
                          {i > 0 && <span className={`h-0.5 flex-1 ${i <= stepIndex ? "bg-forest-700" : "bg-blush-200"}`} />}
                          <span className={`grid size-10 shrink-0 place-items-center rounded-full ${done ? "bg-forest-800 text-white" : "bg-blush-100 text-ink-soft"}`}>
                            <Icon className="size-5" />
                          </span>
                          {i < STEPS.length - 1 && <span className={`h-0.5 flex-1 ${i < stepIndex ? "bg-forest-700" : "bg-blush-200"}`} />}
                        </div>
                        <span className={`text-[11px] font-semibold capitalize ${done ? "text-forest-800" : "text-ink-soft/60"}`}>
                          {step}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <ul className="mt-6 border-t border-blush-100 pt-4 text-sm text-ink-soft">
              {order.items.map((i, idx) => (
                <li key={idx}>{i.qty}× {i.name}</li>
              ))}
            </ul>
          </div>
        )}
      </main>
    </div>
  );
}
