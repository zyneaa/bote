import { motion, useScroll, useSpring, useTransform, useReducedMotion } from "framer-motion";
import { useRef, type ReactNode } from "react";

/**
 * Parallax that is driven by the WINDOW scroll (reliable on every device) and
 * applied via a spring so it stays smooth and never jitters. `strength` is the
 * pixel travel across the element's full viewport pass (positive = lags behind).
 *
 * Uses a single passive scroll listener via framer's useScroll (window target),
 * measuring the element with a rect update, so it also works inside AnimatePresence.
 */
export function ParallaxLayer({
  children,
  strength = 40,
  className = "",
}: {
  children: ReactNode;
  strength?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  // Derive progress purely from window scrollY vs the element's document offset.
  const y = useTransform(scrollY, (v) => {
    if (reduce || !ref.current) return 0;
    const r = ref.current.getBoundingClientRect();
    const center = r.top + r.height / 2 + v; // element center in document space
    const viewportCenter = v + window.innerHeight / 2;
    const delta = (center - viewportCenter) / window.innerHeight; // -1..1
    return Math.max(-1, Math.min(1, delta)) * strength;
  });
  const smooth = useSpring(y, { stiffness: 120, damping: 30, mass: 0.4 });

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y: reduce ? 0 : smooth }} className="will-change-transform">
        {children}
      </motion.div>
    </div>
  );
}

/** Global, window-driven background parallax (grid + glows). */
export function useBackgroundParallax() {
  const { scrollY } = useScroll();
  return {
    grid: useTransform(scrollY, (v) => `0px ${-v * 0.15}px`),
    glowA: useTransform(scrollY, (v) => v * 0.18),
    glowB: useTransform(scrollY, (v) => -v * 0.12),
  };
}
