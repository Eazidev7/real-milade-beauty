// Shared types + fallback data (used when the API is unreachable,
// e.g. previewing the static build without the PHP backend).

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  oldPrice?: number | null;
  saveLabel?: string;
  rating: number;
  reviews: number;
  image: string;
  badge?: string;
  category?: string;
  active?: boolean;
  outOfStock?: boolean;
  stockQty?: number;
  costPrice?: number;
  colors?: { name: string; hex: string }[];
}

export interface OrderItem {
  id: string;
  name: string;
  qty: number;
  price: number;
  cost?: number;
  color?: string;
}

export interface Order {
  id: number;
  reference: string;
  customerName: string;
  email: string;
  phone: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  coupon: string;
  deliveryFee: number;
  address: string;
  state: string;
  total: number;
  channel: string;
  status: string;
  /** Nomba's own order/transaction id (our ref is `reference`). */
  providerRef?: string;
  createdAt: string;
}

export interface Coupon {
  id: number;
  code: string;
  type: "percent" | "fixed";
  value: number;
  minOrder: number;
  usageLimit: number | null;
  usedCount: number;
  expiresAt: string | null;
  active: boolean;
}

export interface AppliedCoupon {
  code: string;
  type: "percent" | "fixed";
  value: number;
  discount: number;
}

export interface OfferSettings {
  enabled: boolean;
  title: string;
  text: string;
  code: string;
}

export interface HeroSlide {
  badge: string;
  title: string;
  text: string;
  image: string;
}

export interface CategoryItem {
  label: string;
  icon: string;
}

export interface ContactSettings {
  whatsapp: string;
  phones: string;
  instagram: string;
  tagline: string;
}

export interface DeliverySettings {
  fee: number;
  note: string;
}

// Which payment providers the server is actually configured for
// (computed by settings.php from api/config.php — not editable).
export interface PaymentMethods {
  paystack: boolean;
  nomba: boolean;
}

export interface SiteSettings {
  offer?: OfferSettings;
  hero_slides?: HeroSlide[];
  categories?: CategoryItem[];
  contact?: ContactSettings;
  delivery?: DeliverySettings;
  payments?: PaymentMethods;
}

export const FALLBACK_PRODUCTS: Product[] = [
  {
    id: "princess-acne-cream",
    name: "Princess Acne Cream",
    description: "Solution to acne and pimples (chest, back, face)",
    price: 10000,
    rating: 4.8,
    reviews: 124,
    image: "/images/product-acne-cream.jpg",
    badge: "Bestseller",
    category: "Acne Care",
    active: true,
  },
  {
    id: "face-body-lotion-spf",
    name: "Face & Body Lotion with SPF",
    description: "Brighten, protect and deeply nourish your skin",
    price: 12000,
    rating: 4.9,
    reviews: 210,
    image: "/images/product-lotion-spf.jpg",
    badge: "With SPF",
    category: "With SPF",
    active: true,
  },
  {
    id: "glow-combo-bundle",
    name: "Glow Combo Bundle",
    description: "Acne cream + Face & Body Lotion (Save More)",
    price: 20000,
    oldPrice: 22000,
    saveLabel: "Save 9%",
    rating: 4.9,
    reviews: 86,
    image: "/images/product-glow-combo.jpg",
    badge: "Bundle Deal",
    category: "Bundles & Sets",
    active: true,
  },
  {
    id: "complete-skin-care-set",
    name: "Complete Skin Care Set",
    description: "Cleanse, treat and maintain healthy, glowing skin",
    price: 28000,
    oldPrice: 32000,
    saveLabel: "Save 13%",
    rating: 4.9,
    reviews: 144,
    image: "/images/product-complete-set.jpg",
    badge: "Best Value",
    category: "Bundles & Sets",
    active: true,
  },
];

// `payments` is intentionally absent — it is server truth, never a fallback.
export const FALLBACK_SETTINGS: Required<Omit<SiteSettings, "payments">> = {
  offer: {
    enabled: true,
    title: "Special Offer!",
    text: "Get 10% OFF your first order",
    code: "FIRST10",
  },
  hero_slides: [
    {
      badge: "Organic Skincare",
      title: "Clear, Smooth & Healthy Skin",
      text: "Gentle, effective skincare products formulated to treat acne, even skin tone, and keep your skin soft, bright and hydrated.",
      image: "/images/hero.jpg",
    },
    {
      badge: "With SPF Protection",
      title: "Protect Your Glow Every Day",
      text: "A light weight, non-greasy lotion formulated to brighten, protect and deeply nourish your skin. Enriched with SPF to prevent sunburn and dark spots.",
      image: "/images/hero-lotion.jpg",
    },
  ],
  categories: [
    { label: "Acne Care", icon: "ScanFace" },
    { label: "Brightening", icon: "Sparkles" },
    { label: "Moisturizing", icon: "Droplet" },
    { label: "With SPF", icon: "Sun" },
    { label: "Body Care", icon: "Leaf" },
    { label: "Bundles & Sets", icon: "Package" },
  ],
  contact: {
    whatsapp: "2349060193257",
    phones: "0906 019 3257 · 0803 245 2417",
    instagram: "@realmiladebeauty",
    tagline:
      "Gentle, effective organic skincare for clear, smooth and healthy skin. Healthy skin, beautiful you.",
  },
  delivery: {
    fee: 0,
    note: "Delivery fee calculated at checkout",
  },
};

export const WHATSAPP_NUMBER = "2349060193257";

export const waLink = (contact?: ContactSettings) =>
  `https://wa.me/${contact?.whatsapp || WHATSAPP_NUMBER}`;

export const formatNaira = (amount: number) =>
  `₦${amount.toLocaleString("en-NG")}`;
