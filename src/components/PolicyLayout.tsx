import Link from "next/link";
import { Leaf } from "lucide-react";

export default function PolicyLayout({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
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
        <h1 className="text-3xl font-extrabold text-ink">{title}</h1>
        <div className="prose-sm mt-6 space-y-5 text-[15px] leading-relaxed text-ink-soft">
          {children}
        </div>
      </main>
    </div>
  );
}
