"use client";

import { useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "framer-motion";
import { Leaf, Menu, Search, ShoppingCart, User, X } from "lucide-react";
import { useShop } from "./ShopContext";

const NAV = [
  { label: "Home", href: "#home" },
  { label: "Shop", href: "#shop" },
  { label: "Skin Solutions", href: "#solutions" },
  { label: "About", href: "#about" },
  { label: "Contact", href: "#contact" },
];

const spring = { type: "spring", stiffness: 260, damping: 26 } as const;

export default function Header() {
  const { count, setCartOpen, searchQuery, setSearchQuery } = useShop();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const reduce = useReducedMotion();

  // hide on scroll down, reveal on scroll up; compact once past the hero
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setHidden(y > prev && y > 120 && !menuOpen && !searchOpen);
    setScrolled(y > 24);
  });

  return (
    <motion.header
      initial={reduce ? false : { y: -80, opacity: 0 }}
      animate={{ y: hidden ? -100 : 0, opacity: hidden ? 0 : 1 }}
      transition={spring}
      className={`sticky top-0 z-50 bg-white/95 backdrop-blur transition-shadow duration-300 ${
        scrolled
          ? "shadow-[0_4px_20px_rgba(0,0,0,0.08)]"
          : "shadow-[0_2px_12px_rgba(0,0,0,0.06)]"
      }`}
    >
      <motion.div
        animate={{ height: scrolled ? 56 : 64 }}
        transition={spring}
        className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6"
      >
        <motion.a
          href="#home"
          className="flex items-center gap-2"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          transition={spring}
        >
          <motion.span
            className="grid size-10 place-items-center rounded-full border-2 border-forest-800 text-forest-800"
            whileHover={{ rotate: -15 }}
            transition={spring}
          >
            <Leaf className="size-5" strokeWidth={2.2} />
          </motion.span>
          <span className="leading-tight">
            <span className="block text-[15px] font-extrabold tracking-wide text-ink">
              REAL MILADE
            </span>
            <span className="block text-[15px] font-extrabold tracking-wide text-ink">
              BEAUTY
            </span>
          </span>
        </motion.a>

        <nav
          className="hidden items-center gap-8 lg:flex"
          onMouseLeave={() => setHovered(null)}
        >
          {NAV.map((item) => (
            <a
              key={item.label}
              href={item.href}
              onMouseEnter={() => setHovered(item.label)}
              className="relative pb-1 text-[15px] font-medium text-ink transition-colors hover:text-forest-700"
            >
              {item.label}
              {hovered === item.label && (
                <motion.span
                  layoutId="nav-underline"
                  className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-forest-700"
                  transition={spring}
                />
              )}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2">
          <AnimatePresence>
            {searchOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8, width: 0 }}
                animate={{ opacity: 1, y: 0, width: "auto" }}
                exit={{ opacity: 0, y: -8, width: 0 }}
                transition={spring}
                className="absolute inset-x-0 top-full overflow-hidden border-t border-blush-200 bg-white px-4 py-3 shadow-md sm:static sm:border-0 sm:p-0 sm:shadow-none"
              >
                <input
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    document
                      .getElementById("shop")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }}
                  placeholder="Search products…"
                  className="w-full rounded-full border border-blush-200 bg-blush-50 px-4 py-2.5 text-sm outline-none focus:border-forest-600 sm:w-48 sm:py-1.5"
                />
              </motion.div>
            )}
          </AnimatePresence>

          <IconButton
            label="Search"
            onClick={() => {
              setSearchOpen((o) => !o);
              if (searchOpen) setSearchQuery("");
            }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={searchOpen ? "x" : "search"}
                initial={{ rotate: -90, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                exit={{ rotate: 90, opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="grid"
              >
                {searchOpen ? <X className="size-5" /> : <Search className="size-5" />}
              </motion.span>
            </AnimatePresence>
          </IconButton>

          <motion.a
            href="#contact"
            aria-label="Account"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            transition={spring}
            className="hidden size-10 place-items-center rounded-full text-ink transition-colors hover:bg-blush-100 sm:grid"
          >
            <User className="size-5" />
          </motion.a>

          <IconButton label="Open cart" onClick={() => setCartOpen(true)} className="relative">
            <ShoppingCart className="size-5" />
            <motion.span
              key={count}
              initial={reduce ? false : { scale: 0.4 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 500, damping: 15 }}
              className="absolute -top-0.5 -right-0.5 grid size-5 place-items-center rounded-full bg-rose-accent text-[11px] font-bold text-white"
            >
              {count}
            </motion.span>
          </IconButton>

          <IconButton
            label="Menu"
            onClick={() => setMenuOpen((o) => !o)}
            className="lg:hidden"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={menuOpen ? "x" : "menu"}
                initial={{ rotate: -90, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                exit={{ rotate: 90, opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="grid"
              >
                {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
              </motion.span>
            </AnimatePresence>
          </IconButton>
        </div>
      </motion.div>

      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="overflow-hidden border-t border-blush-200 bg-white lg:hidden"
          >
            <motion.div
              className="px-4 py-3"
              initial="hidden"
              animate="show"
              variants={{
                show: { transition: { staggerChildren: 0.05, delayChildren: 0.05 } },
              }}
            >
              {NAV.map((item) => (
                <motion.a
                  key={item.label}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  variants={{
                    hidden: { opacity: 0, x: -12 },
                    show: { opacity: 1, x: 0 },
                  }}
                  whileTap={{ scale: 0.98 }}
                  className="block rounded-lg px-3 py-2.5 text-[15px] font-medium text-ink hover:bg-blush-100"
                >
                  {item.label}
                </motion.a>
              ))}
            </motion.div>
          </motion.nav>
        )}
      </AnimatePresence>
    </motion.header>
  );
}

function IconButton({
  label,
  onClick,
  className = "",
  children,
}: {
  label: string;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.button
      aria-label={label}
      onClick={onClick}
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.9 }}
      transition={spring}
      className={`grid size-10 place-items-center rounded-full text-ink transition-colors hover:bg-blush-100 ${className}`}
    >
      {children}
    </motion.button>
  );
}
