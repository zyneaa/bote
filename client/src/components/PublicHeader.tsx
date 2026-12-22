import { useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

type Item = { to: string; label: string };

const NAV: Item[] = [
  { to: "/projects", label: "Projects" },
  { to: "/esports", label: "E-Sports" },
  { to: "/selections", label: "Selections" },
  { to: "/singer", label: "Singer" },
  { to: "/performance", label: "Performance" },
];

// Preserved across page remounts so the horizontal nav doesn't jump back to the
// first item every time a later item is tapped.
let navScrollLeft = 0;

/** Slim public header with brand + section links (used on showcase pages). */
export function PublicHeader({ title }: { title?: string }) {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const navRef = useRef<HTMLElement>(null);
  const active = (to: string) => pathname === to || pathname.startsWith(to + "/");

  // Restore the nav's horizontal scroll after each remount.
  useEffect(() => {
    if (navRef.current) navRef.current.scrollLeft = navScrollLeft;
  }, [pathname]);

  return (
    <header className="sticky top-0 z-30 border-b-3 border-fg bg-base/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-2.5 sm:px-5 md:flex-row md:items-center md:justify-between md:gap-3">
        <button
          onClick={() => nav("/")}
          className="flex min-w-0 items-center gap-2 text-fg"
          aria-label="Home"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <img src="/logo.png" alt="" className="h-8 w-8 shrink-0 object-contain" />
          <span className="truncate text-sm font-extrabold uppercase tracking-tight">
            {title ?? "Fresher Welcome"}
          </span>
        </button>
        <nav
          ref={navRef}
          onScroll={(e) => {
            navScrollLeft = e.currentTarget.scrollLeft;
          }}
          className="-mx-4 flex items-center gap-1 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mx-0 md:flex-wrap md:justify-end md:overflow-visible md:px-0"
        >
          {NAV.map((n) => (
            <button
              key={n.label}
              onClick={() => nav(n.to)}
              className={`shrink-0 border-3 px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] transition ${
                active(n.to)
                  ? "border-fg bg-fg text-white"
                  : "border-fg/40 text-fg/60 hover:border-fg hover:text-fg"
              }`}
            >
              {n.label}
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
}
