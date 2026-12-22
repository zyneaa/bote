import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Gamepad2, Loader2, Users } from "lucide-react";
import { api, ESPORTS_GAMES, type EsportsTeam } from "../lib/api";
import { PublicHeader } from "../components/PublicHeader";
import { Meteors, RevealText, SpotlightCard } from "../components/Aceternity";
import { Ticker } from "../components/ui";
import { gameSlug } from "./EsportsGamePage";

export default function EsportsPage() {
  const nav = useNavigate();
  const [teams, setTeams] = useState<EsportsTeam[] | null>(null);

  useEffect(() => {
    api
      .showcase()
      .then((s) => {
        setTeams(s.esports_teams);
      })
      .catch(() => setTeams([]));
  }, []);

  const countFor = (name: string) => (teams ?? []).filter((t) => t.active && t.game === name).length;

  const gameCards = ESPORTS_GAMES.map((g) => ({
    to: `/esports/games/${gameSlug(g.name)}`,
    title: g.name,
    desc: `${g.solo ? "Solo" : "Teams"} · ${countFor(g.name)} ${g.solo ? "players" : "squads"}`,
    Icon: Users,
    logo: g.logo as string,
  }));

  const cards = [...gameCards];

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Ticker text="E-SPORTS · MLBB · MAGIC CHESS · EFOOTBALL" />
      <PublicHeader />

      <div className="relative mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-5 sm:py-8">
        <Meteors count={12} className="opacity-60" />

        <div className="relative mb-6 flex items-center gap-4">
          <img src="/esports.png" alt="" className="h-16 w-16 shrink-0 object-contain sm:h-20 sm:w-20" />
          <div>
            <p className="mb-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.3em] text-fg/40">
              <Gamepad2 className="h-3.5 w-3.5" /> E-Sports
            </p>
            <h1 className="text-2xl font-extrabold uppercase leading-none tracking-tight text-fg sm:text-4xl">
              <RevealText text="UCSM E-Sports" />
            </h1>
            <p className="mt-1 text-[10px] font-extrabold uppercase tracking-[0.3em] text-fg sm:text-xs">
              Season-2
            </p>
          </div>
        </div>

        {teams === null ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : (
          <div className="relative grid gap-4 sm:grid-cols-2">
            {cards.map((c, i) => (
              <motion.div
                key={c.to}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ delay: i * 0.08, duration: 0.4, ease: "easeOut" }}
              >
                <SpotlightCard className="h-full border-3 border-fg bg-base">
                  <button onClick={() => nav(c.to)} className="flex h-full w-full items-stretch text-left">
                    <div className="flex w-28 shrink-0 items-center justify-center overflow-hidden p-2">
                      {c.logo ? (
                        <img src={c.logo} alt="" className="h-20 w-20 object-contain" />
                      ) : (
                        <c.Icon className="h-6 w-6 text-fg" strokeWidth={2} />
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 p-4">
                      <h2 className="text-lg font-extrabold uppercase leading-tight tracking-tight text-fg">{c.title}</h2>
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-fg/40">{c.desc}</p>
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
