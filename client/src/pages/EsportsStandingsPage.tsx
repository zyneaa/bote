import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Loader2, Trophy, Users } from "lucide-react";
import { api, ESPORTS_GAMES, type EsportsTeam, type Standing } from "../lib/api";
import { PublicHeader } from "../components/PublicHeader";
import { RevealText } from "../components/Aceternity";
import { Ticker } from "../components/ui";
import { StandingsTable } from "../components/StandingsTable";
import { gameSlug } from "./EsportsGamePage";

type League = "Male" | "Female";

/** Magic Chess standings table: per-game score columns instead of P/W/L. */
function ChessStandingsTable({ rows, onOpenTeam }: { rows: Standing[]; onOpenTeam?: (team: string) => void }) {
  return (
    <div className="overflow-x-auto border-3 border-fg bg-base">
      <table className="w-full min-w-[480px] border-collapse text-left">
        <thead>
          <tr className="border-b-3 border-fg bg-fg text-white">
            <th className="px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em]">#</th>
            <th className="px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em]">Players</th>
            <th className="px-3 py-2 text-center text-[10px] font-extrabold uppercase tracking-[0.15em]">Game-1</th>
            <th className="px-3 py-2 text-center text-[10px] font-extrabold uppercase tracking-[0.15em]">Game-2</th>
            <th className="px-3 py-2 text-center text-[10px] font-extrabold uppercase tracking-[0.15em]">Game-3</th>
            <th className="px-3 py-2 text-center text-[10px] font-extrabold uppercase tracking-[0.15em]">Pts</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <motion.tr
              key={r.id}
              initial={{ opacity: 0, x: -10 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ delay: i * 0.04, duration: 0.3 }}
              className="border-b-2 border-fg/20 last:border-b-0"
            >
              <td className="px-3 py-2 text-sm font-extrabold tabular-nums text-fg/60">{r.rank || i + 1}</td>
              <td className="break-words px-3 py-2 text-sm font-extrabold uppercase text-fg">
                {onOpenTeam ? (
                  <button type="button" onClick={() => onOpenTeam(r.team)} className="text-left hover:underline">
                    {r.team}
                  </button>
                ) : (
                  r.team
                )}
              </td>
              <td className="px-3 py-2 text-center text-sm tabular-nums text-fg/70">{r.game1}</td>
              <td className="px-3 py-2 text-center text-sm tabular-nums text-fg/70">{r.game2}</td>
              <td className="px-3 py-2 text-center text-sm tabular-nums text-fg/70">{r.game3}</td>
              <td className="px-3 py-2 text-center text-sm font-extrabold tabular-nums text-accent">{r.points}</td>
            </motion.tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Public per-game standings page: /esports/games/:slug/standings */
export default function EsportsStandingsPage() {
  const nav = useNavigate();
  const { slug } = useParams();
  const [teams, setTeams] = useState<EsportsTeam[] | null>(null);
  const [standings, setStandings] = useState<Standing[]>([]);
  const [league, setLeague] = useState<League>("Male");

  const game = ESPORTS_GAMES.find((g) => gameSlug(g.name) === slug);
  const isMlbb = game?.name === "Mobile Legends: Bang Bang";
  const isChess = game?.name === "Magic Chess: Go Go";
  const isEfootball = game?.name === "eFootball";
  const LEAGUES: League[] = ["Male", "Female"];

  useEffect(() => {
    api
      .showcase()
      .then((s) => {
        setTeams(s.esports_teams);
        setStandings(s.standings);
      })
      .catch(() => setTeams([]));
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

  const entries = (teams ?? []).filter((t) => t.active && t.game === game.name);
  const gameStandings = standings.filter((r) => r.game === game.name);

  // Team/player name (lowercased) -> profile id, so standing rows can open the
  // matching profile.
  const byName = new Map((teams ?? []).map((t) => [t.name.toLowerCase(), t.id]));
  const openProfile = (name: string) => {
    const id = byName.get(name.toLowerCase());
    if (id) nav(`/esports/teams/${id}`);
  };

  const leagueStandings = (list: EsportsTeam[]): Standing[] =>
    [...list]
      .sort((a, b) => b.points - a.points || b.won - a.won || a.name.localeCompare(b.name))
      .map((t, i) => ({
        id: t.id,
        rank: i + 1,
        team: t.name,
        game: t.game,
        stage: "group",
        played: t.won + t.lost,
        won: t.won,
        lost: t.lost,
        points: t.points,
        game1: 0,
        game2: 0,
        game3: 0,
        sort_order: t.sort_order,
      }));

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Ticker text={`E-SPORTS · ${game.short.toUpperCase()} · STANDINGS`} />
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
            <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.25em] text-fg/40">Standings</p>
          </div>
        </div>

        {teams === null ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : isMlbb ? (
          <div>
            <div className="mb-6 flex flex-wrap gap-2">
              {LEAGUES.map((lg) => (
                <button
                  key={lg}
                  onClick={() => setLeague(lg)}
                  className={`flex items-center gap-2 border-3 px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] transition ${
                    league === lg
                      ? "border-fg bg-acid text-fg shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
                      : "border-fg/40 bg-base text-fg/50 hover:border-fg hover:text-fg"
                  }`}
                >
                  {lg} League
                </button>
              ))}
            </div>
            {(() => {
              const rows = leagueStandings(entries.filter((t) => t.league === league));
              return rows.length ? (
                <StandingsTable rows={rows} teamLabel="Teams" onOpenTeam={openProfile} />
              ) : (
                <p className="border-3 border-dashed border-fg/20 py-8 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-fg/30">
                  No standings yet
                </p>
              );
            })()}
          </div>
        ) : isChess || (game.solo && gameStandings.some((r) => r.stage === "A" || r.stage === "B")) ? (
          /* Grouped stages (Group A / Group B / Final). Magic Chess uses
             per-game score columns; others use the standard P/W/L table.
             eFootball shows only the two group tables (no Final). */
          <div className="space-y-10">
            {((isChess
              ? ([
                  { key: "A", label: "Group A" },
                  { key: "B", label: "Group B" },
                  { key: "final", label: "Final" },
                ] as const)
              : ([
                  { key: "A", label: "Group A" },
                  { key: "B", label: "Group B" },
                ] as const)
            )).map((stg) => {
              const rows = gameStandings.filter((r) => (r.stage || "A") === stg.key);
              return (
                <section key={stg.key}>
                  <div className="mb-4 flex items-center gap-2 border-b-3 border-fg pb-2">
                    <Trophy className="h-5 w-5 text-fg" />
                    <h2 className="text-lg font-extrabold uppercase tracking-[0.15em] text-fg">{stg.label}</h2>
                    <span className="ml-auto text-[10px] font-bold uppercase tracking-[0.2em] text-fg/40">
                      {rows.length} players
                    </span>
                  </div>
                  {rows.length ? (
                    isChess ? <ChessStandingsTable rows={rows} onOpenTeam={openProfile} /> : <StandingsTable rows={rows} teamLabel="Players" onOpenTeam={openProfile} />
                  ) : (
                    <p className="border-3 border-dashed border-fg/20 py-6 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-fg/30">
                      No standings yet
                    </p>
                  )}
                </section>
              );
            })}
          </div>
        ) : gameStandings.length ? (
          <StandingsTable rows={gameStandings} onOpenTeam={openProfile} />
        ) : entries.length ? (
          <div className="mb-6 flex items-center gap-2">
            <Trophy className="h-5 w-5 text-fg" />
            <StandingsTable rows={leagueStandings(entries)} onOpenTeam={openProfile} />
          </div>
        ) : (
          <p className="border-3 border-dashed border-fg/20 py-8 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-fg/30">
            No standings yet
          </p>
        )}

        {isEfootball ? null : (
          <div className="mt-8 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-fg/40">
            <Users className="h-4 w-4" /> {entries.length} {game.solo ? "players" : "teams"}
          </div>
        )}
      </div>
    </div>
  );
}
