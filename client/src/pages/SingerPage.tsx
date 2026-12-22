import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Loader2, MicVocal, Vote } from "lucide-react";
import { api, type PublicState } from "../lib/api";
import { PublicHeader } from "../components/PublicHeader";
import { RevealText, SpotlightCard } from "../components/Aceternity";
import { CandidateLightbox, type ZoomItem } from "../components/CandidateLightbox";
import { Ticker } from "../components/ui";
import { ViewOnlyFooter } from "./SelectionsPage";

/** View-only Singer page: shows the singers. Sign in on the home page to vote. */
export default function SingerPage() {
  const nav = useNavigate();
  const [state, setState] = useState<PublicState | null>(null);
  const [zoom, setZoom] = useState<ZoomItem | null>(null);

  useEffect(() => {
    api.state().then(setState).catch(() => setState(null));
  }, []);

  const singers = state?.candidates.filter((c) => c.category === "SINGER" && c.active) ?? [];

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Ticker text="SINGER · VOTE FOR YOUR FAVOURITE VOICE" />
      <PublicHeader />

      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-5 sm:py-8">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <MicVocal className="h-8 w-8 text-fg" strokeWidth={2} />
          <h1 className="text-2xl font-extrabold uppercase leading-none tracking-tight text-fg sm:text-4xl">
            <RevealText text="Singer" />
          </h1>
        </div>

        {state === null ? (
          <div className="flex h-48 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>
        ) : !singers.length ? (
          <p className="py-16 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-fg/30">No singers yet</p>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {singers.map((c, i) => (
              <motion.div
                key={c.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ delay: i * 0.05, duration: 0.35, ease: "easeOut" }}
              >
                <SpotlightCard className="border-3 border-fg bg-base">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setZoom({ id: c.id, name: c.name, photo: c.photo, number: null, song: c.song })}
                    onKeyDown={(e) => e.key === "Enter" && setZoom({ id: c.id, name: c.name, photo: c.photo, number: null, song: c.song })}
                    className="cursor-pointer"
                  >
                  <div className="relative aspect-square w-full bg-edge">
                    {c.photo ? (
                      <img src={c.photo} alt={c.name} className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-fg/15"><MicVocal className="h-12 w-12" /></div>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 p-2">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-extrabold uppercase tracking-wide text-fg">{c.name}</p>
                      {c.song ? (
                        <p className="break-words text-[10px] font-bold uppercase tracking-wide text-fg/50">{c.song}</p>
                      ) : null}
                    </div>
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
