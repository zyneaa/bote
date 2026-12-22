import type { ReactNode } from "react";

/** Thick-bordered brutalist panel. */
export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`border-3 border-fg bg-base ${className}`}>
      {children}
    </div>
  );
}

/** Chunky uppercase label with bracket ticks. */
export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 border border-fg/80 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-fg/70">
      {children}
    </span>
  );
}

/** Section heading with a raw monitor label. */
export function SectionTitle({ n, children }: { n: string; children: ReactNode }) {
  return (
    <div className="mb-3 flex items-center gap-3">
      <span className="bg-acid px-2 py-0.5 text-xs font-extrabold text-fg">{n}</span>
      <h2 className="text-sm font-extrabold uppercase tracking-[0.25em] text-fg">{children}</h2>
      <span className="h-[3px] flex-1 bg-fg/20" />
    </div>
  );
}

/** Top status bar ticker. */
export function Ticker({ text }: { text: string }) {
  return (
    <div className="overflow-hidden border-y-3 border-fg bg-acid text-fg">
      <div className="marquee flex w-max whitespace-nowrap py-1 text-xs font-extrabold uppercase tracking-[0.3em]">
        <span className="px-4">{text} ///</span>
        <span className="px-4">{text} ///</span>
        <span className="px-4">{text} ///</span>
        <span className="px-4">{text} ///</span>
      </div>
    </div>
  );
}

/** Full-width "Eliminated" banner. */
export function EliminatedBanner({ className = "" }: { className?: string }) {
  return (
    <div className={`border-3 border-danger bg-danger/10 ${className}`}>
      <p className="py-6 text-center text-sm font-extrabold uppercase tracking-[0.35em] text-danger">
        Eliminated
      </p>
    </div>
  );
}
