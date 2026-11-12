import PolicyLayout from "@/components/PolicyLayout";

export const metadata = { title: "Delivery Policy — Real Milade Beauty" };

export default function DeliveryPage() {
  return (
    <PolicyLayout title="Delivery Policy">
      <p>
        We deliver across Nigeria through trusted courier and dispatch
        partners.
      </p>
      <h2 className="pt-2 text-lg font-bold text-ink">Delivery times</h2>
      <p>
        Lagos: 1–2 business days. Other states: 2–5 business days. Orders
        placed on weekends or public holidays are processed the next business
        day.
      </p>
      <h2 className="pt-2 text-lg font-bold text-ink">Delivery fees</h2>
      <p>
        Delivery fees are calculated and shown at checkout before you pay —
        no hidden charges.
      </p>
      <h2 className="pt-2 text-lg font-bold text-ink">Tracking</h2>
      <p>
        After ordering, keep your order reference — you can check your order
        status anytime on our{" "}
        <a href="/track/" className="font-semibold text-forest-800 underline">
          Track Order
        </a>{" "}
        page. We will also contact you on WhatsApp or by phone when your order
        is on the way.
      </p>
      <h2 className="pt-2 text-lg font-bold text-ink">Failed deliveries</h2>
      <p>
        Please ensure your phone number and address are accurate. If a
        delivery fails because we could not reach you or the address was
        incorrect, re-delivery charges may apply.
      </p>
    </PolicyLayout>
  );
}
