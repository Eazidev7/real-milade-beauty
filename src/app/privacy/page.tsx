import PolicyLayout from "@/components/PolicyLayout";

export const metadata = { title: "Privacy Policy — Real Milade Beauty" };

export default function PrivacyPage() {
  return (
    <PolicyLayout title="Privacy Policy">
      <p>
        Real Milade Beauty respects your privacy. This policy explains what
        information we collect when you shop with us and how we use it.
      </p>
      <h2 className="pt-2 text-lg font-bold text-ink">What we collect</h2>
      <p>
        When you place an order we collect your name, email address, phone
        number, and delivery address. Payment card details are processed
        securely by Paystack — we never see or store your card information.
      </p>
      <h2 className="pt-2 text-lg font-bold text-ink">How we use it</h2>
      <p>
        Your details are used only to process and deliver your order, contact
        you about your order status, and provide customer support. We do not
        sell or share your personal information with third parties for
        marketing.
      </p>
      <h2 className="pt-2 text-lg font-bold text-ink">Cookies</h2>
      <p>
        We use your browser&apos;s local storage to remember your shopping
        cart. No advertising or tracking cookies are used.
      </p>
      <h2 className="pt-2 text-lg font-bold text-ink">Contact</h2>
      <p>
        Questions about your data? Reach us on WhatsApp at 0906 019 3257 or
        Instagram @realmiladebeauty.
      </p>
    </PolicyLayout>
  );
}
