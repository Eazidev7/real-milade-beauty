"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import HeroVisual from "./HeroVisual";
import {
  ChevronLeft,
  ChevronRight,
  Droplets,
  Leaf,
  MoveRight,
  ShieldCheck,
} from "lucide-react";
import WhatsAppIcon from "./WhatsAppIcon";
import { FALLBACK_SETTINGS, waLink } from "@/lib/products";
import { useShop } from "./ShopContext";

const FEATURES = [
  { icon: Leaf, label: "Organic Formula" },
  { icon: ShieldCheck, label: "Skin Safe" },
  { icon: Droplets, label: "Deep Nourishment" },
];

const spring = { type: "spring", stiffness: 220, damping: 24 } as const;

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.05 } },
  exit: { transition: { staggerChildren: 0.04, staggerDirection: -1 } },
};

const item = {
  hidden: { opacity: 0, y: 28, filter: "blur(4px)" },
  show: { opacity: 1, y: 0, filter: "blur(0px)", transition: spring },
  exit: { opacity: 0, y: -16, filter: "blur(4px)", transition: { duration: 0.2 } },
};

export default function Hero() {
  const { settings } = useShop();
  const reduce = useReducedMotion();
  const slides =
    settings.hero_slides && settings.hero_slides.length > 0
      ? settings.hero_slides
      : FALLBACK_SETTINGS.hero_slides;
  const [[slide, dir], setSlide] = useState<[number, number]>([0, 0]);
  const go = (d: number) =>
    setSlide(([s]) => [(s + d + slides.length) % slides.length, d]);
  const jump = (i: number) => setSlide(([s]) => [i, i > s ? 1 : -1]);
  const current = slides[Math.min(slide, slides.length - 1)];

  return (
    <section id="home" className="overflow-x-clip bg-gradient-to-br from-blush-100 via-blush-200 to-blush-100">
      <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:py-14">
        <div className="relative min-h-[380px] sm:min-h-[420px]">
          <AnimatePresence mode="wait" initial={!reduce}>
            <motion.div
              key={slide}
              variants={reduce ? undefined : container}
              initial="hidden"
              animate="show"
              exit="exit"
            >
              <motion.span
                variants={item}
                className="inline-flex items-center gap-2 rounded-full bg-white/80 px-4 py-1.5 text-sm font-medium text-ink shadow-sm"
              >
                <motion.span
                  animate={{ rotate: [0, -12, 0] }}
                  transition={{ repeat: Infinity, repeatDelay: 2.5, duration: 0.8 }}
                >
                  <Leaf className="size-4 text-forest-700" />
                </motion.span>
                {current.badge}
              </motion.span>

              <motion.h1
                variants={item}
                className="mt-5 text-4xl leading-[1.08] font-extrabold tracking-tight text-ink sm:text-5xl"
              >
                {current.title}
              </motion.h1>

              <motion.p
                variants={item}
                className="mt-5 max-w-md text-[15px] leading-relaxed text-ink-soft"
              >
                {current.text}
              </motion.p>

              <motion.div variants={item} className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
                {FEATURES.map(({ icon: Icon, label }) => (
                  <motion.span
                    key={label}
                    whileHover={{ y: -2 }}
                    className="flex items-center gap-2 text-sm font-medium text-ink"
                  >
                    <Icon className="size-5 text-forest-700" />
                    {label}
                  </motion.span>
                ))}
              </motion.div>

              <motion.div variants={item} className="mt-8 flex flex-wrap items-center gap-4">
                <motion.a
                  href="#shop"
                  whileHover={{ y: -3, scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  transition={spring}
                  className="group inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest-800 px-7 py-3.5 text-[15px] font-semibold text-white shadow-lg shadow-forest-800/25 hover:bg-forest-900 sm:w-auto"
                >
                  Shop Now
                  <MoveRight className="size-4 transition-transform group-hover:translate-x-1" />
                </motion.a>
                <motion.a
                  href={waLink(settings.contact)}
                  target="_blank"
                  rel="noopener noreferrer"
                  whileHover={{ y: -3, scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  transition={spring}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-ink/25 bg-white/60 px-6 py-3.5 text-[15px] font-semibold text-ink hover:bg-white sm:w-auto"
                >
                  <WhatsAppIcon className="size-5 text-forest-700" />
                  Chat on WhatsApp
                </motion.a>
              </motion.div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="relative px-4 py-6 sm:px-6">
          <HeroVisual
            image={current.image}
            alt={current.title}
            slide={slide}
            dir={dir}
          />

          <ArrowButton side="left" onClick={() => go(-1)} label="Previous slide">
            <ChevronLeft className="size-5" />
          </ArrowButton>
          <ArrowButton side="right" onClick={() => go(1)} label="Next slide">
            <ChevronRight className="size-5" />
          </ArrowButton>

          <div className="absolute -bottom-3 left-1/2 flex -translate-x-1/2 gap-2">
            {slides.map((_, i) => (
              <motion.button
                key={i}
                aria-label={`Go to slide ${i + 1}`}
                onClick={() => jump(i)}
                animate={{ width: i === slide ? 24 : 10 }}
                transition={spring}
                className={`h-2.5 rounded-full ${
                  i === slide ? "bg-forest-800" : "bg-ink/25 hover:bg-ink/40"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function ArrowButton({
  side,
  onClick,
  label,
  children,
}: {
  side: "left" | "right";
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <motion.button
      aria-label={label}
      onClick={onClick}
      whileHover={{ scale: 1.12, x: side === "left" ? -2 : 2 }}
      whileTap={{ scale: 0.9 }}
      transition={spring}
      className={`absolute top-1/2 z-20 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-md hover:bg-blush-100 sm:size-11 ${
        side === "left" ? "left-0 lg:-left-3" : "right-0 lg:-right-3"
      }`}
    >
      {children}
    </motion.button>
  );
}
