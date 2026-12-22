import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Gamepad2, Loader2, Search } from "lucide-react";
import { api, type EsportsTeam } from "../lib/api";
import { PublicHeader } from "../components/PublicHeader";
import { RevealText, SpotlightCard } from "../components/Aceternity";
import { Ticker } from "../components/ui";

export default function EsportsTeamsPage() {
  const nav = useNavigate();
  const [teams, setTeams] = useState<EsportsTeam[] | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    api.showcase().then((s) => setTeams(s.esports_teams)).catch(() => setTeams([]));
  }, []);

  const q = query.trim().toLowerCase();
  const active = (teams ?? []).filter((t) => t.active);
  const filtered = q
    ? active.filter((t) => t.name.toLowerCase().includes(q) || t.game.toLowerCase().includes(q))
    : active;

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Ticker text="E-SPORTS · TEAMS" />
      <PublicHeader />

      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-5 sm:py-8">
        <button
          onClick={() => nav("/esports")}
          className="mb-4 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg/50 hover:text-fg"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> E-Sports
        </button>

        <h1 className="mb-6 text-2xl font-extrabold uppercase leading-none tracking-tight text-fg sm:text-4xl">
          <RevealText text="Teams" />
        </h1>

        {/* Search across every entry (teams and solo players). */}
        <div className="relative mb-6">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg/40" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="SEARCH TEAMS / PLAYERS"
            className="w-full border-3 border-fg bg-input py-2.5 pl-9 pr-3 text-sm font-bold uppercase tracking-[0.1em] outline-none placeholder:text-fg/30 focus:border-acid"
          />
        </div>

        {teams === null ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : !filtered.length ? (
          <p className="py-16 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-fg/30">
            {q ? "No matches" : "No teams yet"}
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {filtered
              .map((t, i) => (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ delay: i * 0.06, duration: 0.4, ease: "easeOut" }}
                >
                  <SpotlightCard className="h-full border-3 border-fg bg-base">
                    <button onClick={() => nav(`/esports/teams/${t.id}`)} className="flex h-full w-full flex-col text-left">
                      <div className="relative aspect-square w-full overflow-hidden border-b-3 border-fg bg-edge">
                        {t.logo ? (
                          <img src={t.logo} alt={t.name} className="h-full w-full object-cover transition duration-500 group-hover/spotlight:scale-105" loading="lazy" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-fg/20">
                            <Gamepad2 className="h-12 w-12" />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-1 flex-col p-3">
                        <h2 className="break-words text-base font-extrabold uppercase leading-tight tracking-tight text-fg">{t.name}</h2>
                        {t.game ? <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-fg/40">{t.game}</p> : null}
                        <span className="mt-auto flex items-center gap-1.5 pt-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg">
                          View <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </button>
                  </SpotlightCard>
                </motion.div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
