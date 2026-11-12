"use client";

import { useRef } from "react";
import Image from "next/image";
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import { Leaf, Sparkles } from "lucide-react";

const spring = { type: "spring", stiffness: 220, damping: 24 } as const;
const tiltSpring = { stiffness: 150, damping: 20, mass: 0.6 };

interface Props {
  image: string;
  alt: string;
  slide: number;
  dir: number;
}

/**
 * 3D-feel product showcase: perspective tilt that follows the cursor,
 * parallax depth layers, a moving light glare, and an idle float.
 */
export default function HeroVisual({ image, alt, slide, dir }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  // cursor position normalised to -0.5..0.5
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, tiltSpring);
  const sy = useSpring(my, tiltSpring);

  const rotateX = useTransform(sy, [-0.5, 0.5], [12, -12]);
  const rotateY = useTransform(sx, [-0.5, 0.5], [-14, 14]);

  // deeper layers move further than shallow ones
  const imgX = useTransform(sx, [-0.5, 0.5], [-14, 14]);
  const imgY = useTransform(sy, [-0.5, 0.5], [-10, 10]);
  const badgeX = useTransform(sx, [-0.5, 0.5], [-34, 34]);
  const badgeY = useTransform(sy, [-0.5, 0.5], [-26, 26]);
  const leafX = useTransform(sx, [-0.5, 0.5], [22, -22]);
  const leafY = useTransform(sy, [-0.5, 0.5], [16, -16]);
  const shadowX = useTransform(sx, [-0.5, 0.5], [30, -30]);
  const shadowY = useTransform(sy, [-0.5, 0.5], [40, 10]);

  // glare spotlight follows the cursor
  const glareX = useTransform(sx, [-0.5, 0.5], [0, 100]);
  const glareY = useTransform(sy, [-0.5, 0.5], [0, 100]);
  const glare = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.45), rgba(255,255,255,0) 55%)`;
  const shadow = useMotionTemplate`${shadowX}px ${shadowY}px 60px rgba(176,30,82,0.22)`;

  const onMove = (e: React.PointerEvent) => {
    if (reduce || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLeave = () => {
    mx.set(0);
    my.set(0);
  };

  const imageVariants = {
    enter: (d: number) => ({ x: reduce ? 0 : d * 80, opacity: 0, scale: 0.92, rotateY: d * 25 }),
    center: { x: 0, opacity: 1, scale: 1, rotateY: 0 },
    exit: (d: number) => ({ x: reduce ? 0 : d * -80, opacity: 0, scale: 0.92, rotateY: d * -25 }),
  };

  return (
    <motion.div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      style={{ perspective: 1200 }}
      className="relative"
      initial={reduce ? false : { opacity: 0, y: 30, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ ...spring, delay: 0.15 }}
    >
      {/* idle float */}
      <motion.div
        animate={reduce ? undefined : { y: [0, -10, 0] }}
        transition={{ repeat: Infinity, duration: 5, ease: "easeInOut" }}
        style={{ transformStyle: "preserve-3d" }}
      >
        {/* tilting card */}
        <motion.div
          style={{
            rotateX: reduce ? 0 : rotateX,
            rotateY: reduce ? 0 : rotateY,
            transformStyle: "preserve-3d",
            boxShadow: shadow,
          }}
          className="relative aspect-[714/407] rounded-3xl"
        >
          {/* image layer (depth 1) */}
          <motion.div
            style={{ x: imgX, y: imgY, transformStyle: "preserve-3d" }}
            className="absolute inset-0 overflow-hidden rounded-3xl bg-blush-200"
          >
            <AnimatePresence custom={dir} initial={false} mode="popLayout">
              <motion.div
                key={slide}
                custom={dir}
                variants={imageVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={spring}
                className="absolute inset-0"
              >
                <Image
                  src={image}
                  alt={alt}
                  fill
                  priority
                  className="object-cover"
                  sizes="(min-width: 1024px) 50vw, 100vw"
                />
              </motion.div>
            </AnimatePresence>

            {/* light glare */}
            <motion.div
              style={{ background: glare }}
              className="pointer-events-none absolute inset-0 mix-blend-soft-light"
            />
            {/* edge sheen */}
            <div className="pointer-events-none absolute inset-0 rounded-3xl ring-1 ring-white/40 ring-inset" />
          </motion.div>

          {/* floating badge (depth 3 — pops forward) */}
          <motion.div
            style={{ x: badgeX, y: badgeY, translateZ: 70 }}
            className="absolute -top-4 -right-3 sm:-top-6 sm:-right-6"
          >
            <motion.div
              animate={reduce ? undefined : { rotate: [-3, 3, -3] }}
              transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
              className="flex items-center gap-2 rounded-2xl bg-white/90 px-3.5 py-2.5 shadow-xl shadow-forest-900/15 backdrop-blur"
            >
              <span className="grid size-8 place-items-center rounded-full bg-forest-800 text-white">
                <Sparkles className="size-4" />
              </span>
              <span className="leading-tight">
                <span className="block text-[11px] font-semibold text-ink-soft">
                  Dermatologist
                </span>
                <span className="block text-xs font-extrabold text-ink">
                  Tested & Safe
                </span>
              </span>
            </motion.div>
          </motion.div>

          {/* floating rating chip (depth 2) */}
          <motion.div
            style={{ x: leafX, y: leafY, translateZ: 45 }}
            className="absolute -bottom-5 -left-3 sm:-bottom-6 sm:-left-6"
          >
            <motion.div
              animate={reduce ? undefined : { y: [0, -6, 0] }}
              transition={{ repeat: Infinity, duration: 3.5, ease: "easeInOut", delay: 0.8 }}
              className="flex items-center gap-2 rounded-2xl bg-forest-900/95 px-3.5 py-2.5 text-white shadow-xl shadow-forest-900/25 backdrop-blur"
            >
              <span className="text-amber-300">★★★★★</span>
              <span className="text-xs font-bold">4.9 · 560+ reviews</span>
            </motion.div>
          </motion.div>

          {/* decorative leaves (depth 2, drift opposite to cursor) */}
          <motion.div
            style={{ x: leafX, y: leafY, translateZ: 30 }}
            className="pointer-events-none absolute -top-8 -left-8 text-forest-700/70"
          >
            <motion.div
              animate={reduce ? undefined : { rotate: [-25, -15, -25] }}
              transition={{ repeat: Infinity, duration: 6, ease: "easeInOut" }}
            >
              <Leaf className="size-14 drop-shadow-lg" />
            </motion.div>
          </motion.div>
          <motion.div
            style={{ x: badgeX, y: badgeY, translateZ: 20 }}
            className="pointer-events-none absolute -right-6 -bottom-8 text-forest-600/60"
          >
            <motion.div
              animate={reduce ? undefined : { rotate: [150, 165, 150] }}
              transition={{ repeat: Infinity, duration: 7, ease: "easeInOut" }}
            >
              <Leaf className="size-12 drop-shadow-lg" />
            </motion.div>
          </motion.div>
        </motion.div>
      </motion.div>

      {/* ground shadow */}
      <motion.div
        style={{ x: useTransform(sx, [-0.5, 0.5], [-20, 20]) }}
        className="pointer-events-none absolute inset-x-10 -bottom-4 h-8 rounded-[100%] bg-rose-dark/15 blur-xl"
      />
    </motion.div>
  );
}
