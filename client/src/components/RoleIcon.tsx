import type { ReactElement, SVGProps } from "react";

/**
 * Monochrome role glyphs for MLBB. Drawn to inherit the current text color
 * (`currentColor`) so they stay coherent with the site palette rather than
 * using the official coloured art.
 *
 * Unknown/blank roles render nothing.
 */
const GLYPHS: Record<string, (p: SVGProps<SVGSVGElement>) => ReactElement> = {
  // Roamer — a shield (protector / initiator).
  roamer: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}>
      <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" />
    </svg>
  ),
  // Jungler — crossed blades (retribution / farm).
  jungler: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}>
      <path d="M5 4l9 9" />
      <path d="M19 4l-9 9" />
      <path d="M4 20l3-1 1-3-4 4z" />
      <path d="M20 20l-3-1-1-3 4 4z" />
    </svg>
  ),
  // Midlaner — a mage orb with spark (magic burst).
  midlaner: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}>
      <circle cx="12" cy="12" r="5" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" />
    </svg>
  ),
  // Offlaner — a barbell (raw strength).
  offlaner: (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}>
      <path d="M4 12h16" />
      <path d="M4 8v8M20 8v8" />
      <path d="M7 9.5v5M17 9.5v5" />
    </svg>
  ),
  // Gold Laner — a coin (marksman / farm).
  "gold laner": (p) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v8M9.5 10h5M9.5 14h5" />
    </svg>
  ),
};

export function RoleIcon({ role, className = "h-3.5 w-3.5" }: { role: string; className?: string }) {
  const Glyph = GLYPHS[role.trim().toLowerCase()];
  if (!Glyph) return null;
  return <Glyph className={className} aria-hidden />;
}
