import Header from "@/components/Header";
import Hero from "@/components/Hero";
import OfferBanner from "@/components/OfferBanner";
import Categories from "@/components/Categories";
import BestSellers from "@/components/BestSellers";
import TrustBadges from "@/components/TrustBadges";
import WhatsAppCTA from "@/components/WhatsAppCTA";
import Footer from "@/components/Footer";
import CartDrawer from "@/components/CartDrawer";
import Reveal from "@/components/Reveal";
import { FALLBACK_PRODUCTS } from "@/lib/products";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://realmiladebeauty.com";

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "Real Milade Beauty",
      url: SITE_URL,
      contactPoint: {
        "@type": "ContactPoint",
        telephone: "+234-906-019-3257",
        contactType: "customer service",
        areaServed: "NG",
      },
    },
    {
      "@type": "WebSite",
      name: "Real Milade Beauty",
      url: SITE_URL,
    },
    {
      "@type": "ItemList",
      itemListElement: FALLBACK_PRODUCTS.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: {
          "@type": "Product",
          name: p.name,
          description: p.description,
          image: `${SITE_URL}${p.image}`,
          brand: { "@type": "Brand", name: "Real Milade Beauty" },
          offers: {
            "@type": "Offer",
            price: p.price,
            priceCurrency: "NGN",
            availability: "https://schema.org/InStock",
          },
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: p.rating,
            reviewCount: p.reviews,
          },
        },
      })),
    },
  ],
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Header />
      <main>
        <Hero />
        <Reveal>
          <OfferBanner />
        </Reveal>
        <Reveal>
          <Categories />
        </Reveal>
        <Reveal>
          <BestSellers />
        </Reveal>
        <Reveal>
          <TrustBadges />
        </Reveal>
        <Reveal>
          <WhatsAppCTA />
        </Reveal>
      </main>
      <Footer />
      <CartDrawer />
    </>
  );
}
