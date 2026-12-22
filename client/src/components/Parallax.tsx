import { motion, useScroll, useSpring, useTransform, useReducedMotion } from "framer-motion";
import { createContext, useContext, useRef, type ReactNode, type RefObject } from "react";

/** Provides the scrollable element a nested ParallaxLayer should track. */
export const ScrollContainerContext = createContext<RefObject<HTMLElement> | null>(null);

/**
 * Container-driven parallax for a custom scroll region (not the window).
 * `strength` is the pixel travel across the element's full pass through the
 * container's viewport. Positive = lags behind the scroll for a depth feel.
 */
export function ContainerParallax({
  children,
  strength = 30,
  className = "",
}: {
  children: ReactNode;
  strength?: number;
  className?: string;
}) {
  const container = useContext(ScrollContainerContext);
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollY } = useScroll(container ? { container } : undefined);
  const y = useTransform(scrollY, (v) => {
    if (reduce || !ref.current) return 0;
    const r = ref.current.getBoundingClientRect();
    const center = r.top + r.height / 2 + v;
    const viewportCenter = v + window.innerHeight / 2;
    const delta = (center - viewportCenter) / window.innerHeight;
    return Math.max(-1, Math.min(1, delta)) * strength;
  });
  const smooth = useSpring(y, { stiffness: 90, damping: 26, mass: 0.5 });

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y: reduce ? 0 : smooth }} className="will-change-transform">
        {children}
      </motion.div>
    </div>
  );
}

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
  const smooth = useSpring(y, { stiffness: 90, damping: 26, mass: 0.5 });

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
    grid: useTransform(scrollY, (v) => `0px ${-v * 0.3}px`),
    glowA: useTransform(scrollY, (v) => v * 0.35),
    glowB: useTransform(scrollY, (v) => -v * 0.28),
  };
}
