"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  CheckCircle2,
  Loader2,
  Lock,
  Minus,
  Plus,
  ShoppingCart,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import WhatsAppIcon from "./WhatsAppIcon";
import { useShop } from "./ShopContext";
import { formatNaira, waLink, type AppliedCoupon } from "@/lib/products";
import { api } from "@/lib/api";

type Phase = "cart" | "verifying" | "paid" | "error";

export default function CartDrawer() {
  const {
    items,
    subtotal,
    cartOpen,
    setCartOpen,
    setQty,
    removeItem,
    clearCart,
    settings,
  } = useShop();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [state, setState] = useState("");
  const [phase, setPhase] = useState<Phase>("cart");
  const [reference, setReference] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  // true once a pay-on-delivery order has been placed (changes the success copy)
  const [pod, setPod] = useState(false);

  // Remember checkout details so a returning customer only types them once.
  useEffect(() => {
    try {
      const saved = localStorage.getItem("rmb-checkout");
      if (!saved) return;
      const d = JSON.parse(saved);
      if (d.name) setName(d.name);
      if (d.email) setEmail(d.email);
      if (d.phone) setPhone(d.phone);
      if (d.address) setAddress(d.address);
      if (d.state) setState(d.state);
    } catch {
      /* ignore corrupt data */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        "rmb-checkout",
        JSON.stringify({ name, email, phone, address, state })
      );
    } catch {
      /* private mode */
    }
  }, [name, email, phone, address, state]);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);
  const [couponError, setCouponError] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);

  const discount = coupon
    ? Math.min(
        coupon.type === "percent"
          ? Math.round((subtotal * coupon.value) / 100)
          : coupon.value,
        subtotal
      )
    : 0;
  const deliveryFee = settings.delivery?.fee ?? 0;
  const total = subtotal - discount + deliveryFee;

  const nombaReady = settings.payments?.nomba === true;

  const applyCoupon = async () => {
    const code = couponInput.trim();
    if (!code) return;
    setCouponBusy(true);
    setCouponError("");
    try {
      const res = await api.validateCoupon(code, subtotal);
      setCoupon({
        code: res.code,
        type: res.type,
        value: res.value,
        discount: res.discount,
      });
      setCouponInput("");
    } catch (e) {
      setCoupon(null);
      setCouponError(
        e instanceof Error ? e.message : "Could not validate coupon"
      );
    } finally {
      setCouponBusy(false);
    }
  };

  const fail = (msg: string) => {
    setPhase("error");
    setMessage(msg);
  };

  // Records the order in the DB. Returns null when the API is
  // unreachable so checkout can still proceed gracefully.
  const recordOrder = async (channel: "whatsapp" | "nomba" | "pod") => {
    try {
      return await api.createOrder({
        channel,
        name,
        email,
        phone,
        address,
        state,
        coupon: coupon?.code,
        items: items.map((i) => ({ id: i.product.id, qty: i.qty, color: i.color })),
      });
    } catch {
      return null;
    }
  };

  const detailsOk = () => {
    if (!phone.trim() || !address.trim()) {
      fail("Enter your phone number and delivery address.");
      return false;
    }
    return true;
  };

  // Nomba is a hosted checkout: the server creates the order (it holds the
  // client secret) and returns a link. We send the browser there; Nomba
  // returns the customer to /payment/complete/ when they are finished.
  const payWithNomba = async () => {
    if (!detailsOk()) return;
    setPod(false);
    setBusy(true);
    const order = await recordOrder("nomba");
    setBusy(false);

    if (!order?.checkoutLink) {
      fail(
        "Nomba did not return a checkout link. Please try again, or check out via WhatsApp."
      );
      return;
    }

    try {
      localStorage.setItem("rmb-pending-payment", order.reference);
    } catch {
      /* private mode */
    }
    window.location.href = order.checkoutLink;
  };

  // Pay on delivery: no payment provider involved. The order is created in
  // 'processing' and the courier collects on arrival.
  const payOnDelivery = async () => {
    if (!detailsOk()) return;
    setBusy(true);
    const order = await recordOrder("pod");
    setBusy(false);
    if (!order) {
      fail("Could not place the order. Please try again.");
      return;
    }
    setPod(true);
    setReference(order.reference);
    setPhase("paid");
    clearCart();
    setCoupon(null);
  };

  const whatsappCheckout = async () => {
    if (!detailsOk()) return;
    setBusy(true);
    const order = await recordOrder("whatsapp");
    setBusy(false);
    const lines = items.map(
      (i) =>
        `- ${i.qty}x ${i.product.name}${i.color ? ` [${i.color}]` : ""} (${formatNaira(i.product.price * i.qty)})`
    );
    let msg = `Hello Real Milade Beauty! I'd like to order:\n${lines.join(
      "\n"
    )}\n\nSubtotal: ${formatNaira(order?.subtotal ?? subtotal)}`;
    const off = order?.discount ?? discount;
    const code = order?.coupon || coupon?.code;
    if (off > 0) msg += `\nCoupon ${code}: -${formatNaira(off)}`;
    const fee = order?.deliveryFee ?? deliveryFee;
    if (fee > 0) msg += `\nDelivery: ${formatNaira(fee)}`;
    msg += `\nTotal: ${formatNaira(order?.total ?? total)}`;
    msg += `\nDeliver to: ${name || "—"}, ${phone}, ${address}${state ? `, ${state}` : ""}`;
    if (order?.reference) msg += `\nOrder ref: ${order.reference}`;
    if (name) msg += `\nName: ${name}`;
    window.open(
      `${waLink(settings.contact)}?text=${encodeURIComponent(msg)}`,
      "_blank"
    );
  };

  return (
    <>
      <div
        onClick={() => setCartOpen(false)}
        className={`fixed inset-0 z-[60] bg-ink/40 transition-opacity ${
          cartOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <aside
        className={`fixed top-0 right-0 z-[70] flex h-full w-full max-w-sm flex-col bg-white shadow-2xl transition-transform duration-300 ${
          cartOpen ? "translate-x-0" : "translate-x-full"
        }`}
        aria-hidden={!cartOpen}
      >
        <div className="flex items-center justify-between border-b border-blush-200 px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
            <ShoppingCart className="size-5" /> Your Cart
          </h2>
          <button
            aria-label="Close cart"
            onClick={() => setCartOpen(false)}
            className="grid size-9 place-items-center rounded-full text-ink hover:bg-blush-100"
          >
            <X className="size-5" />
          </button>
        </div>

        {phase === "paid" ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
            <CheckCircle2 className="size-16 text-forest-700" />
            <h3 className="text-xl font-bold text-ink">
              {pod ? "Order placed!" : "Payment successful!"}
            </h3>
            <p className="text-sm leading-relaxed text-ink-soft">
              {pod
                ? "You'll pay when your order arrives. Reference:"
                : "Thank you for your order. Reference:"}
              <br />
              <code className="font-semibold text-ink">{reference}</code>
            </p>
            <p className="text-xs text-ink-soft">
              We&apos;ll reach out shortly to confirm your delivery details.
            </p>
            <button
              onClick={() => {
                setPhase("cart");
                setCartOpen(false);
              }}
              className="mt-3 inline-flex items-center gap-2 rounded-full bg-forest-800 px-6 py-3 text-sm font-semibold text-white hover:bg-forest-900"
            >
              Continue Shopping
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                  <ShoppingCart className="size-12 text-ink/15" />
                  <p className="text-sm text-ink-soft">
                    Your cart is empty.
                    <br />
                    Add a product to get started.
                  </p>
                </div>
              ) : (
                <ul className="space-y-4">
                  {items.map(({ product, qty, color }) => (
                    <li
                      key={`${product.id}|${color}`}
                      className="flex gap-3 rounded-xl border border-blush-200 p-3"
                    >
                      <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-blush-100">
                        <Image
                          src={product.image}
                          alt={product.name}
                          fill
                          className="object-cover"
                          sizes="64px"
                        />
                      </div>
                      <div className="flex flex-1 flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[13px] leading-snug font-bold text-ink">
                            {product.name}
                            {color && (
                              <span className="ml-1.5 text-xs font-normal text-ink-soft">
                                · {color}
                              </span>
                            )}
                          </p>
                          <button
                            aria-label={`Remove ${product.name}`}
                            onClick={() => removeItem(`${product.id}|${color}`)}
                            className="text-ink/40 transition-colors hover:text-rose-accent"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                        <p className="mt-0.5 text-sm font-bold text-rose-accent">
                          {formatNaira(product.price)}
                        </p>
                        <div className="mt-auto flex items-center gap-3 pt-1.5">
                          <button
                            aria-label="Decrease quantity"
                            onClick={() => setQty(`${product.id}|${color}`, qty - 1)}
                            className="grid size-7 place-items-center rounded-full border border-blush-200 text-ink hover:bg-blush-100"
                          >
                            <Minus className="size-3.5" />
                          </button>
                          <span className="min-w-4 text-center text-sm font-semibold">
                            {qty}
                          </span>
                          <button
                            aria-label="Increase quantity"
                            onClick={() => setQty(`${product.id}|${color}`, qty + 1)}
                            className="grid size-7 place-items-center rounded-full border border-blush-200 text-ink hover:bg-blush-100"
                          >
                            <Plus className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-blush-200 px-5 py-4">
                <div className="flex items-center justify-between text-sm text-ink">
                  <span>Subtotal</span>
                  <span>{formatNaira(subtotal)}</span>
                </div>

                {coupon ? (
                  <div className="mt-2 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-forest-100 px-3 py-1 text-xs font-bold text-forest-800">
                      <Tag className="size-3.5" /> {coupon.code}
                      <button
                        aria-label="Remove coupon"
                        onClick={() => setCoupon(null)}
                        className="ml-0.5 rounded-full hover:text-rose-dark"
                      >
                        <X className="size-3.5" />
                      </button>
                    </span>
                    <span className="text-sm font-semibold text-forest-700">
                      −{formatNaira(discount)}
                    </span>
                  </div>
                ) : (
                  <div className="mt-2.5">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && applyCoupon()}
                        placeholder="Promo code (try FIRST10)"
                        className="flex-1 rounded-full border border-blush-200 bg-blush-50 px-4 py-2 text-sm uppercase outline-none placeholder:normal-case placeholder:text-ink-soft/60 focus:border-forest-600"
                      />
                      <button
                        onClick={applyCoupon}
                        disabled={couponBusy || !couponInput.trim()}
                        className="rounded-full border border-forest-800 px-4 text-sm font-semibold text-forest-800 transition-colors hover:bg-forest-50 disabled:opacity-50"
                      >
                        {couponBusy ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          "Apply"
                        )}
                      </button>
                    </div>
                    {couponError && (
                      <p className="mt-1.5 text-xs text-rose-dark">{couponError}</p>
                    )}
                  </div>
                )}

                <div className="mt-2 flex items-center justify-between text-sm text-ink">
                  <span>Delivery</span>
                  <span>
                    {deliveryFee > 0 ? formatNaira(deliveryFee) : "FREE"}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between border-t border-blush-100 pt-2.5 text-base font-bold text-ink">
                  <span>Total</span>
                  <span>{formatNaira(total)}</span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    autoComplete="name"
                    name="name"
                    className="col-span-2 w-full rounded-full border border-blush-200 bg-blush-50 px-4 py-2.5 text-sm outline-none placeholder:text-ink-soft/60 focus:border-forest-600"
                  />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email (optional)"
                    autoComplete="email"
                    name="email"
                    className="w-full rounded-full border border-blush-200 bg-blush-50 px-4 py-2.5 text-sm outline-none placeholder:text-ink-soft/60 focus:border-forest-600"
                  />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Phone *"
                    autoComplete="tel"
                    inputMode="tel"
                    name="phone"
                    className="w-full rounded-full border border-blush-200 bg-blush-50 px-4 py-2.5 text-sm outline-none placeholder:text-ink-soft/60 focus:border-forest-600"
                  />
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Delivery address *"
                    autoComplete="street-address"
                    name="address"
                    className="col-span-2 w-full rounded-full border border-blush-200 bg-blush-50 px-4 py-2.5 text-sm outline-none placeholder:text-ink-soft/60 focus:border-forest-600"
                  />
                  <input
                    type="text"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="State"
                    autoComplete="address-level1"
                    name="state"
                    className="col-span-2 w-full rounded-full border border-blush-200 bg-blush-50 px-4 py-2.5 text-sm outline-none placeholder:text-ink-soft/60 focus:border-forest-600"
                  />
                </div>

                {phase === "error" && message && (
                  <p className="mt-2 text-xs leading-relaxed text-rose-dark">
                    {message}
                  </p>
                )}

                <button
                  onClick={payWithNomba}
                  disabled={phase === "verifying" || busy || !nombaReady}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest-800 py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-forest-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {phase === "verifying" || busy ? (
                    <>
                      <Loader2 className="size-5 animate-spin" />
                      {phase === "verifying"
                        ? "Verifying payment…"
                        : "Redirecting to Nomba…"}
                    </>
                  ) : (
                    <>
                      <Lock className="size-4" />
                      Pay {formatNaira(total)} with Nomba
                    </>
                  )}
                </button>
                {!nombaReady && (
                  <p className="mt-2 text-center text-xs text-ink-soft">
                    Payments are not configured yet — see api/config.php
                  </p>
                )}

                <button
                  onClick={payOnDelivery}
                  disabled={phase === "verifying" || busy}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full border border-forest-800 py-3 text-[15px] font-semibold text-forest-800 transition-colors hover:bg-forest-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Pay on delivery
                </button>
                <p className="mt-2 text-center text-[11px] text-ink-soft">
                  Pay the courier when it arrives — we&apos;ll confirm by phone first.
                </p>

                <div className="my-3 flex items-center gap-3 text-xs text-ink-soft">
                  <span className="h-px flex-1 bg-blush-200" />
                  or
                  <span className="h-px flex-1 bg-blush-200" />
                </div>

                <button
                  onClick={whatsappCheckout}
                  disabled={busy}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-forest-800 py-3 text-[15px] font-semibold text-forest-800 transition-colors hover:bg-forest-50 disabled:opacity-50"
                >
                  <WhatsAppIcon className="size-5" />
                  Checkout on WhatsApp
                </button>
              </div>
            )}
          </>
        )}
      </aside>
    </>
  );
}
