"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { api } from "@/lib/api";

type State = "checking" | "paid" | "failed";

export default function PaymentCompletePage() {
  const [state, setState] = useState<State>("checking");
  const [reference, setReference] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref") ?? params.get("reference") ?? "";
    setReference(ref);

    if (!ref) {
      setState("failed");
      return;
    }

    // The server re-checks the payment with Nomba before it will confirm.
    api
      .verifyNomba(ref)
      .then(() => {
        setState("paid");
        try {
          localStorage.removeItem("rmb-cart");
          localStorage.removeItem("rmb-pending-payment");
        } catch {
          /* private mode */
        }
      })
      .catch(() => setState("failed"));
  }, []);

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-5 py-16 text-center">
      {state === "checking" && (
        <>
          <Loader2 className="size-12 animate-spin text-forest-700" />
          <h1 className="mt-5 text-xl font-bold text-ink">Confirming your payment…</h1>
          <p className="mt-2 text-sm text-ink-soft">
            Please don&apos;t close this page.
          </p>
        </>
      )}

      {state === "paid" && (
        <>
          <CheckCircle2 className="size-16 text-forest-700" />
          <h1 className="mt-5 text-2xl font-bold text-ink">Payment successful</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            Thank you for your order. We&apos;ve emailed your confirmation.
          </p>
          {reference && (
            <p className="mt-3 text-sm text-ink">
              Reference:{" "}
              <code className="font-semibold">{reference}</code>
            </p>
          )}
          <Link
            href="/track/"
            className="mt-6 inline-flex items-center justify-center rounded-full bg-forest-800 px-6 py-3 text-sm font-semibold text-white hover:bg-forest-900"
          >
            Track this order
          </Link>
          <Link href="/" className="mt-3 text-sm font-semibold text-forest-700">
            Continue shopping
          </Link>
        </>
      )}

      {state === "failed" && (
        <>
          <XCircle className="size-16 text-rose-accent" />
          <h1 className="mt-5 text-2xl font-bold text-ink">
            We could not confirm your payment
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            If you were charged, send us the reference below and we will sort it
            out. It usually confirms within a few minutes.
          </p>
          {reference && (
            <p className="mt-3 text-sm text-ink">
              Reference:{" "}
              <code className="font-semibold">{reference}</code>
            </p>
          )}
          <Link
            href="/track/"
            className="mt-6 inline-flex items-center justify-center rounded-full border border-forest-800 px-6 py-3 text-sm font-semibold text-forest-800 hover:bg-forest-50"
          >
            Check the order again
          </Link>
        </>
      )}
    </main>
  );
}
