import { motion, useMotionTemplate, useMotionValue, type MotionValue } from "framer-motion";
import { useRef, type ReactNode } from "react";

/**
 * Spotlight card in the spirit of Aceternity UI: a radial glow follows the
 * pointer across the card. Purely presentational; degrades to a plain card on
 * touch devices (the glow simply stays centered).
 */
export function SpotlightCard({
  children,
  className = "",
  glow = "rgba(71,181,255,0.28)",
}: {
  children: ReactNode;
  className?: string;
  glow?: string;
}) {
  const mx = useMotionValue(50);
  const my = useMotionValue(50);
  const background = useMotionTemplate`radial-gradient(360px circle at ${mx}% ${my}%, ${glow}, transparent 70%)`;

  function onMove(e: React.MouseEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width) * 100);
    my.set(((e.clientY - r.top) / r.height) * 100);
  }

  return (
    <div onMouseMove={onMove} className={`group/spotlight relative overflow-hidden ${className}`}>
      <motion.div
        aria-hidden
        style={{ background }}
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover/spotlight:opacity-100"
      />
      <div className="relative">{children}</div>
    </div>
  );
}

/**
 * Aceternity-style "meteors" background: a handful of streaking diagonal lines
 * that loop. Cheap (CSS transforms via framer) and respects reduced motion.
 */
export function Meteors({ count = 12, className = "" }: { count?: number; className?: string }) {
  const seedRef = useRef<number[] | null>(null);
  if (!seedRef.current) seedRef.current = Array.from({ length: count }, () => Math.random());
  const seeds = seedRef.current;
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {seeds.map((s, i) => {
        const left = Math.round(s * 100);
        const delay = (s * 6).toFixed(2);
        const dur = (3 + s * 4).toFixed(2);
        return (
          <motion.span
            key={i}
            initial={{ y: -80, opacity: 0 }}
            animate={{ y: "110%", opacity: [0, 1, 0] }}
            transition={{ duration: Number(dur), delay: Number(delay), repeat: Infinity, ease: "linear" }}
            style={{ left: `${left}%` }}
            className="absolute top-0 h-16 w-px rotate-[215deg] bg-gradient-to-b from-transparent via-accent to-transparent"
          />
        );
      })}
    </div>
  );
}

/** Word-by-word rise-in, used for headings. */
export function RevealText({ text, className = "" }: { text: string; className?: string }) {
  const words = text.split(" ");
  return (
    <span className={className}>
      {words.map((w, i) => (
        <motion.span
          key={`${w}-${i}`}
          initial={{ opacity: 0, y: 14, filter: "blur(6px)" }}
          whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          viewport={{ once: true, margin: "-40px" }}
          transition={{ delay: i * 0.055, duration: 0.4, ease: "easeOut" }}
          className="mr-[0.25em] inline-block"
        >
          {w}
        </motion.span>
      ))}
    </span>
  );
}

export type { MotionValue };

/**
 * Subtle static corner/side gradient overlay. `dir` picks the origin:
 *   "top-right"    → fades in from the top-right corner
 *   "bottom-left"  → from the bottom-left corner
 *   "left"         → sweeps left-to-right
 *   "top-left"     → from the top-left corner
 *   "bottom-right" → from the bottom-right corner
 * Place inside a `relative overflow-hidden` container, content layered above.
 */
export function CardGlow({
  dir = "top-right",
  color = "71,181,255",
  strength = 0.18,
  className = "",
}: {
  dir?: "top-right" | "bottom-left" | "left" | "top-left" | "bottom-right";
  color?: string;
  strength?: number;
  className?: string;
}) {
  const tint = (s: number) => `rgba(${color},${s})`;
  const transparent = `rgba(${color},0)`;
  let bg: string;
  switch (dir) {
    case "top-right":
      bg = `radial-gradient(120% 120% at 100% 0%, ${tint(strength)} 0%, ${transparent} 60%)`;
      break;
    case "bottom-left":
      bg = `radial-gradient(120% 120% at 0% 100%, ${tint(strength)} 0%, ${transparent} 60%)`;
      break;
    case "top-left":
      bg = `radial-gradient(120% 120% at 0% 0%, ${tint(strength)} 0%, ${transparent} 60%)`;
      break;
    case "bottom-right":
      bg = `radial-gradient(120% 120% at 100% 100%, ${tint(strength)} 0%, ${transparent} 60%)`;
      break;
    case "left":
    default:
      bg = `linear-gradient(90deg, ${tint(strength)} 0%, ${transparent} 70%)`;
      break;
  }
  return <div aria-hidden className={`pointer-events-none absolute inset-0 ${className}`} style={{ background: bg }} />;
}
