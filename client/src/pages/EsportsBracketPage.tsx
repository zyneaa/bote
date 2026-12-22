import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Loader2 } from "lucide-react";
import { api, ESPORTS_GAMES, type EsportsBracket, type EsportsTeam } from "../lib/api";
import { PublicHeader } from "../components/PublicHeader";
import { RevealText } from "../components/Aceternity";
import { Ticker } from "../components/ui";
import { gameSlug } from "./EsportsGamePage";

type League = "Male" | "Female";

/** One matchup card, with its round title bar on top. */
function MatchCard({
  m,
  index,
  title,
  onOpenTeam,
}: {
  m: EsportsBracket;
  index: number;
  title: string;
  onOpenTeam?: (name: string) => void;
}) {
  const decided = m.score_a !== 0 || m.score_b !== 0;
  const aWins = decided && m.score_a > m.score_b;
  const bWins = decided && m.score_b > m.score_a;
  const side = (name: string, score: number, win: boolean) => (
    <div className={`flex items-center justify-between gap-3 border-b-2 border-fg/15 px-3 py-2 last:border-b-0 ${win ? "bg-acid" : ""}`}>
      {name && onOpenTeam ? (
        <button
          type="button"
          onClick={() => onOpenTeam(name)}
          className="min-w-0 break-words text-left text-sm font-extrabold uppercase text-fg hover:underline"
        >
          {name}
        </button>
      ) : (
        <span className={`min-w-0 break-words text-sm font-extrabold uppercase ${name ? "text-fg" : "text-fg/30"}`}>{name || "TBD"}</span>
      )}
      <span className={`shrink-0 text-sm font-extrabold tabular-nums ${win ? "text-fg" : "text-fg/50"}`}>{score}</span>
    </div>
  );
  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ delay: index * 0.04, duration: 0.3 }}
    >
      {/* Round title above the match, underlined (not boxed). */}
      <div className="mb-2.5 border-b-2 border-fg pb-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-fg">
        {title}
      </div>
      <div className="border-3 border-fg bg-base">
        {side(m.team_a, m.score_a, aWins)}
        {side(m.team_b, m.score_b, bWins)}
      </div>
    </motion.div>
  );
}

/** Public per-game knockout bracket page: /esports/games/:slug/bracket */
export default function EsportsBracketPage() {
  const nav = useNavigate();
  const { slug } = useParams();
  const [brackets, setBrackets] = useState<EsportsBracket[] | null>(null);
  const [teams, setTeams] = useState<EsportsTeam[]>([]);
  const [league, setLeague] = useState<League>("Male");

  const game = ESPORTS_GAMES.find((g) => gameSlug(g.name) === slug);
  const isMlbb = game?.name === "Mobile Legends: Bang Bang";
  const isEfootball = game?.name === "eFootball";
  const LEAGUES: League[] = ["Male", "Female"];

  useEffect(() => {
    api
      .showcase()
      .then((s) => {
        setBrackets(s.brackets);
        setTeams(s.esports_teams);
      })
      .catch(() => setBrackets([]));
  }, []);

  if (!game) {
    return (
      <div className="flex min-h-[100dvh] flex-col">
        <PublicHeader />
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-fg/40">Game not found</p>
          <button onClick={() => nav("/esports")} className="border-3 border-fg bg-acid px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] text-fg">
            Back to e-sports
          </button>
        </div>
      </div>
    );
  }

  const rows = (brackets ?? []).filter(
    (b) => b.game === game.name && (!isMlbb || b.league === league),
  );

  // Team/player name (lowercased) -> profile id, so matchup names link to profiles.
  const byName = new Map(teams.map((t) => [t.name.toLowerCase(), t.id]));
  const openProfile = (name: string) => {
    const id = byName.get(name.toLowerCase());
    if (id) nav(`/esports/teams/${id}`);
  };

  const renderBracket = (list: EsportsBracket[], section?: string) => {
    const rounds = Array.from(new Set(list.map((r) => r.round))).sort((a, b) => a - b);
    // Earlier rounds: "Semi" for the first couple, then generic "Round n".
    const genericFromEnd = (n: number, round: number) => (n <= 2 ? "Semi" : `Round ${round}`);
    const roundLabel = (n: number) => {
      const left = rounds.length - rounds.indexOf(n);
      if (section === "upper") {
        if (left === 1) return "Grand Final";
        if (left === 2) return "Upper Final";
        return genericFromEnd(left - 2, n);
      }
      if (section === "lower") {
        if (left === 1) return "Lower Bracket Final";
        return genericFromEnd(left - 1, n);
      }
      if (section === "playoffs") {
        return genericFromEnd(left, n);
      }
      // No explicit section (e.g. non-MLBB): keep the classic names.
      if (left === 1) return "Final";
      if (left === 2) return "Semifinal";
      if (left === 3) return "Quarterfinal";
      return `Round ${n}`;
    };
    if (!list.length) {
      return (
        <p className="border-3 border-dashed border-fg/20 py-6 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-fg/30">
          No matches yet
        </p>
      );
    }
    return (
      <div className="overflow-x-auto pb-2">
        <div className="flex min-w-max gap-8">
          {rounds.map((rd) => (
            <div key={rd} className="flex w-56 flex-col gap-3">
              <div className="flex flex-1 flex-col justify-around gap-3">
                {list
                  .filter((r) => r.round === rd)
                  .sort((a, b) => a.slot - b.slot)
                  .map((m, i) => (
                    <MatchCard key={m.id} m={m} index={i} title={roundLabel(rd)} onOpenTeam={openProfile} />
                  ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Ticker text={`E-SPORTS · ${game.short.toUpperCase()} · BRACKET`} />
      <PublicHeader />

      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-5 sm:py-8">
        <button
          onClick={() => nav(`/esports/games/${gameSlug(game.name)}`)}
          className="mb-4 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg/50 hover:text-fg"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {game.short}
        </button>

        <div className="mb-6 grid grid-cols-[auto_1fr] items-center gap-4">
          {game.logo ? (
            <img src={game.logo} alt="" className="h-16 w-16 shrink-0 object-contain sm:h-24 sm:w-24" />
          ) : null}
          <div>
            <h1 className="text-2xl font-extrabold uppercase leading-none tracking-tight text-fg sm:text-4xl">
              <RevealText text={game.name} />
            </h1>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.25em] text-fg/40">Bracket</p>
          </div>
        </div>

        {isMlbb ? (
          <div className="mb-6 flex flex-wrap gap-2">
            {LEAGUES.map((lg) => (
              <button
                key={lg}
                onClick={() => setLeague(lg)}
                className={`border-3 px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] transition ${
                  league === lg
                    ? "border-fg bg-acid text-fg shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
                    : "border-fg/40 bg-base text-fg/50 hover:border-fg hover:text-fg"
                }`}
              >
                {lg} League
              </button>
            ))}
          </div>
        ) : null}

        {brackets === null ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : !rows.length ? (
          <p className="border-3 border-dashed border-fg/20 py-8 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-fg/30">
            No bracket yet
          </p>
        ) : isMlbb || isEfootball ? (
          /* Playoffs + double elim (upper + lower). MLBB Female shows upper only. */
          <div className="space-y-10">
            {(isMlbb && league === "Female"
              ? [
                  { key: "upper", label: "Upper Bracket", chip: "bg-acid", chipText: "text-fg" },
                ]
              : [
                  { key: "playoffs", label: "Playoffs", chip: "bg-fg", chipText: "text-white" },
                  { key: "upper", label: "Upper Bracket", chip: "bg-acid", chipText: "text-fg" },
                  { key: "lower", label: "Lower Bracket", chip: "bg-danger", chipText: "text-white" },
                ]
            ).map((sec) => (
              <section key={sec.key}>
                <div className="mb-4 flex items-center gap-2 border-b-3 border-fg pb-2">
                  <span className={`${sec.chip} px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.15em] ${sec.chipText}`}>
                    {sec.key}
                  </span>
                  <h2 className="text-lg font-extrabold uppercase tracking-[0.15em] text-fg">{sec.label}</h2>
                </div>
                {renderBracket(rows.filter((b) => (b.side || "upper") === sec.key), sec.key)}
              </section>
            ))}
          </div>
        ) : (
          renderBracket(rows)
        )}
      </div>
    </div>
  );
}
