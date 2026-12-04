import PolicyLayout from "@/components/PolicyLayout";

export const metadata = { title: "Refund & Returns Policy — Real Milade Beauty" };

export default function RefundPage() {
  return (
    <PolicyLayout title="Refund & Returns Policy">
      <p>
        Your satisfaction matters to us. Please read how returns and refunds
        work at Real Milade Beauty.
      </p>
      <h2 className="pt-2 text-lg font-bold text-ink">Damaged or wrong items</h2>
      <p>
        If your order arrives damaged, or you received the wrong product,
        contact us on WhatsApp within <b>48 hours</b> of delivery with your
        order reference and photos of the item. We will replace the item or
        issue a refund to your original payment method.
      </p>
      <h2 className="pt-2 text-lg font-bold text-ink">Returns</h2>
      <p>
        For hygiene reasons, opened or used skincare products cannot be
        returned unless they arrived damaged or defective. Unopened products
        may be returned within 7 days of delivery; the customer covers return
        delivery costs.
      </p>
      <h2 className="pt-2 text-lg font-bold text-ink">Refund processing</h2>
      <p>
        Approved refunds are processed within 5–10 business days back to the
        original payment method (card payments are refunded to the original
        card through Nomba).
      </p>
      <h2 className="pt-2 text-lg font-bold text-ink">Order cancellation</h2>
      <p>
        Orders can be cancelled free of charge before they are shipped. Once
        shipped, the standard returns process applies.
      </p>
    </PolicyLayout>
  );
}
