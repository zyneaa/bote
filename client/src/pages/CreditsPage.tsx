import { useEffect, useState } from "react";
import { Loader2, Award } from "lucide-react";
import { api, type Credit } from "../lib/api";
import { PublicHeader } from "../components/PublicHeader";
import { RevealText } from "../components/Aceternity";
import { Ticker } from "../components/ui";

/** Format a semester value as "SEMESTER <value>", romanising numeric values. */
function semesterLabel(raw: string): string {
  const s = raw.trim();
  if (!s) return "SEMESTER —";
  // Pure number -> roman numeral.
  if (/^\d+$/.test(s)) {
    return `SEMESTER ${toRoman(Number(s))}`;
  }
  // "Semester 5" / "5th semester" -> keep just the trailing number, romanised.
  const m = s.match(/(\d+)\s*\w*$/);
  if (m) return `SEMESTER ${toRoman(Number(m[1]))}`;
  // Already labelled or free text -> ensure the SEMESTER prefix, drop a leading
  // "semester" word to avoid "SEMESTER SEMESTER IX".
  const withoutLabel = s.replace(/^\s*semester\b[: ]*/i, "").trim();
  return `SEMESTER ${withoutLabel.toUpperCase()}`;
}

function toRoman(n: number): string {
  if (n <= 0 || n >= 4000) return String(n);
  const table: [number, string][] = [
    [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"],
    [100, "C"], [90, "XC"], [50, "L"], [40, "XL"],
    [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
  ];
  let out = "";
  for (const [v, sym] of table) {
    while (n >= v) {
      out += sym;
      n -= v;
    }
  }
  return out;
}

/** Public credits page: stacked cards with job title, name and semester. */
export default function CreditsPage() {
  const [rows, setRows] = useState<Credit[] | null>(null);

  useEffect(() => {
    api
      .state()
      .then((s) => setRows(s.credits ?? []))
      .catch(() => setRows([]));
  }, []);

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Ticker text="ORGANIZER TEAM · FRESHER WELCOME 2026-2027" />
      <PublicHeader />

      <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-5 sm:py-8">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <Award className="h-8 w-8 text-fg" strokeWidth={2} />
          <h1 className="text-2xl font-extrabold uppercase leading-none tracking-tight text-fg sm:text-4xl">
            <RevealText text="Organizer Team" />
          </h1>
        </div>

        {rows === null ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : !rows.length ? (
          <p className="py-16 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-fg/30">
            No credits yet
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((c) => (
              <div key={c.id} className="flex flex-col gap-1.5 bg-base p-4 transition hover:bg-fg/[0.03]">
                <p className="text-base font-extrabold uppercase tracking-[0.15em] text-fg/50">
                  {c.job_title || "—"}
                </p>
                <p className="break-words text-lg font-extrabold uppercase leading-tight tracking-tight text-fg">
                  {c.name}
                </p>
                <p className="text-xs font-bold uppercase tracking-wide text-fg/50">
                  {semesterLabel(c.semester)}
                </p>
                <span className="mt-1 h-px w-full bg-fg/15" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
