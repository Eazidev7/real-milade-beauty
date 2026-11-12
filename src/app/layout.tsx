import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import { ShopProvider } from "@/components/ShopContext";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://realmiladebeauty.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Real Milade Beauty — Organic Skincare Store",
    template: "%s | Real Milade Beauty",
  },
  description:
    "Gentle, effective skincare products formulated to treat acne, even skin tone, and keep your skin soft, bright and hydrated. Fast delivery across Nigeria. Pay securely with Paystack.",
  keywords: [
    "skincare Nigeria",
    "acne cream",
    "face and body lotion",
    "organic skincare",
    "Real Milade Beauty",
    "skincare products Lagos",
  ],
  openGraph: {
    type: "website",
    siteName: "Real Milade Beauty",
    title: "Real Milade Beauty — Organic Skincare",
    description:
      "Gentle, effective skincare for clear, smooth and healthy skin. Shop acne treatments, SPF lotions and glow bundles — delivered across Nigeria.",
    images: [{ url: "/images/hero.jpg", width: 1200, height: 700 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Real Milade Beauty — Organic Skincare",
    description:
      "Clear, smooth & healthy skin. Shop organic skincare with fast delivery across Nigeria.",
    images: ["/images/hero.jpg"],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${poppins.variable} font-sans antialiased`}>
        <ShopProvider>{children}</ShopProvider>
      </body>
    </html>
  );
}
