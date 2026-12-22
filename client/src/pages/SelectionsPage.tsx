import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Crown as CrownIcon, Loader2, Vote } from "lucide-react";
import { api, categoryMeta, type Category, type PublicState } from "../lib/api";
import { PublicHeader } from "../components/PublicHeader";
import { RevealText, SpotlightCard } from "../components/Aceternity";
import { Crown } from "../components/Crown";
import { CandidateLightbox, type ZoomItem } from "../components/CandidateLightbox";
import { Ticker } from "../components/ui";

const CATS: Category[] = ["KING", "QUEEN", "PRINCE", "PRINCESS"];

/** View-only Selections page: shows the nominees. Sign in on the home page to vote. */
export default function SelectionsPage() {
  const nav = useNavigate();
  const [state, setState] = useState<PublicState | null>(null);
  const [zoom, setZoom] = useState<ZoomItem | null>(null);

  useEffect(() => {
    api.state().then(setState).catch(() => setState(null));
  }, []);

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Ticker text="SELECTIONS · KING · QUEEN · PRINCE · PRINCESS" />
      <PublicHeader />

      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-5 sm:py-8">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <CrownIcon className="h-8 w-8 text-fg" strokeWidth={1.75} />
          <h1 className="text-2xl font-extrabold uppercase leading-none tracking-tight text-fg sm:text-4xl">
            <RevealText text="Selections" />
          </h1>
        </div>

        {state === null ? (
          <div className="flex h-48 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>
        ) : (
          <div className="space-y-8">
            {CATS.map((cat) => {
              const list = state.candidates.filter((c) => c.category === cat && c.active);
              if (!list.length) return null;
              return (
                <section key={cat}>
                  <div className="mb-3 flex items-center gap-2">
                    <Crown category={cat} className="h-6 w-6 text-fg sm:h-7 sm:w-7" />
                    <h2 className="text-sm font-extrabold uppercase tracking-[0.25em] text-fg">{categoryMeta[cat].label}</h2>
                    <span className="h-[3px] flex-1 bg-fg/20" />
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {list.map((c, i) => (
                      <motion.div
                        key={c.id}
                        initial={{ opacity: 0, y: 18 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "-40px" }}
                        transition={{ delay: i * 0.05, duration: 0.35, ease: "easeOut" }}
                        className="w-[calc(50%-0.375rem)] sm:w-[calc(33.333%-0.5rem)] lg:w-[calc(25%-0.5625rem)]"
                      >
                        <SpotlightCard className="border-3 border-fg bg-base">
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => setZoom({ id: c.id, name: c.name, photo: c.photo, number: c.sort_order })}
                            onKeyDown={(e) => e.key === "Enter" && setZoom({ id: c.id, name: c.name, photo: c.photo, number: c.sort_order })}
                            className="cursor-pointer"
                          >
                          <div className="relative aspect-[3/4] w-full bg-edge">
                            {c.photo ? (
                              <img src={c.photo} alt={c.name} className="h-full w-full object-cover" loading="lazy" />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-fg/15"><CrownIcon className="h-10 w-10" /></div>
                            )}
                            {c.sort_order != null ? (
                              <span className="absolute left-1.5 top-1.5 bg-white px-1.5 py-0.5 text-[11px] font-extrabold leading-none text-fg">
                                #{String(c.sort_order).padStart(2, "0")}
                              </span>
                            ) : null}
                          </div>
                          <div className="flex items-center justify-between gap-2 p-2">
                            <p className="break-words text-xs font-extrabold uppercase tracking-wide text-fg">{c.name}</p>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                nav("/login", { state: { from: "/vote" } });
                              }}
                              className="flex shrink-0 items-center gap-1 border-2 border-fg bg-acid px-1.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.1em] text-fg active:bg-acid/70"
                            >
                              <Vote className="h-3 w-3" /> Vote
                            </button>
                          </div>
                          </div>
                        </SpotlightCard>
                      </motion.div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      <CandidateLightbox
        item={zoom}
        onClose={() => setZoom(null)}
        onVote={() => nav("/login", { state: { from: "/vote" } })}
      />
      <ViewOnlyFooter onVote={() => nav("/login", { state: { from: "/vote" } })} />
    </div>
  );
}

/** Shared bottom banner for view-only pages. */
export function ViewOnlyFooter({ onVote }: { onVote: () => void }) {
  return (
    <div className="sticky bottom-0 z-30 border-t-3 border-fg bg-base/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-fg/50">View only · sign in to vote</p>
        <button
          onClick={onVote}
          className="flex shrink-0 items-center gap-1.5 border-3 border-fg bg-acid px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
        >
          <Vote className="h-4 w-4" /> Vote now
        </button>
      </div>
    </div>
  );
}
