import { ChessKing, ChessQueen, Drama, MicVocal } from "lucide-react";
import type { Category } from "../lib/api";

/**
 * Category glyph. King/Queen use Lucide chess pieces; Prince/Princess use custom
 * crowns; Singer uses a mic; Performance uses theatre masks. Sized by `className`
 * (default by cat).
 */
export function Crown({ category, className }: { category: Category; className?: string }) {
  const size =
    className ??
    (category === "KING" || category === "QUEEN" ? "h-8 w-8" : category === "PERFORMANCE" ? "h-5 w-5" : "h-8 w-8");

  const props = { className: size, strokeWidth: 1.75, "aria-hidden": true } as const;

  switch (category) {
    case "KING":
      return <ChessKing {...props} />;
    case "QUEEN":
      return <ChessQueen {...props} />;
    case "SINGER":
      return <MicVocal {...props} />;
    case "PERFORMANCE":
      return <Drama {...props} />;
    case "PRINCE":
      return (
        <svg viewBox="0 0 24 24" className={size} fill="currentColor" aria-hidden="true">
          <path d="M3.5 17.5 5.5 6.5l3.4 4.4L12 3l3.1 7.9 3.4-4.4 2 11Z" />
          <rect x="4.5" y="18" width="15" height="2" rx="0.4" />
          <circle cx="12" cy="13.5" r="1" fill="#000" opacity="0.35" />
          <circle cx="5.5" cy="5.8" r="0.9" />
          <circle cx="12" cy="2.4" r="0.9" />
          <circle cx="18.5" cy="5.8" r="0.9" />
        </svg>
      );
    case "PRINCESS":
      return (
        <svg viewBox="0 0 24 24" className={size} fill="currentColor" aria-hidden="true">
          <path d="M4.5 16.5c.7-1 1.2-2.8 1.4-4.4 1.2 1 2.4 1.4 3.1 1.4A2.5 2.5 0 0 1 12 10.2a2.5 2.5 0 0 1 2.5 3.3c.7 0 1.9-.4 3.1-1.4.2 1.6.7 3.4 1.4 4.4Z" />
          <rect x="5.5" y="17" width="13" height="1.8" rx="0.9" />
          <path d="M12 5.6l1.1 1.7L12 8.8l-1.1-1.5 1.1-1.7Z" />
          <circle cx="8.6" cy="16.2" r="0.7" fill="#000" opacity="0.35" />
          <circle cx="15.4" cy="16.2" r="0.7" fill="#000" opacity="0.35" />
        </svg>
      );
  }
}
