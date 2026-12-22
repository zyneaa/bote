import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Gamepad2, Loader2, Search, Trophy, Users } from "lucide-react";
import { api, ESPORTS_GAMES, type EsportsTeam } from "../lib/api";
import { PublicHeader } from "../components/PublicHeader";
import { RevealText, SpotlightCard } from "../components/Aceternity";
import { Ticker } from "../components/ui";

/** URL slug for a game name, e.g. "Mobile Legends: Bang Bang" -> "mobile-legends-bang-bang". */
export function gameSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** Split a team's members blob into individual names. */
function memberList(blob: string): string[] {
  return blob
    .split(/[\n,]/)
    .map((m) => m.trim())
    .filter(Boolean);
}

/**
 * Public view for one e-sports game: standings on top, then the entries. MLBB is
 * played as teams (5-player rosters); Magic Chess and eFootball are solo.
 */
export default function EsportsGamePage() {
  const nav = useNavigate();
  const { slug } = useParams();
  const [teams, setTeams] = useState<EsportsTeam[] | null>(null);
  const [league, setLeague] = useState<"Male" | "Female">("Male");
  const [query, setQuery] = useState("");

  const game = ESPORTS_GAMES.find((g) => gameSlug(g.name) === slug);

  useEffect(() => {
    api
      .showcase()
      .then((s) => {
        setTeams(s.esports_teams);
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

  const q = query.trim().toLowerCase();
  const entries = (teams ?? [])
    .filter((t) => t.active && t.game === game.name)
    .filter((t) => !q || t.name.toLowerCase().includes(q) || t.members.toLowerCase().includes(q));

  // MLBB is split into two leagues (Male/Female); each has its own standings
  // (on the standings page) and its own team list here.
  const LEAGUES: ("Male" | "Female")[] = ["Male", "Female"];
  const isMlbb = game.name === "Mobile Legends: Bang Bang";
  const isChess = game.name === "Magic Chess: Go Go";

  const renderTeamGrid = (list: EsportsTeam[]) =>
    !list.length ? (
      <p className="border-3 border-dashed border-fg/20 py-8 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-fg/30">
        No entries yet
      </p>
    ) : (
      <div className="grid gap-4 sm:grid-cols-2">
        {list.map((t, i) => {
          const players = memberList(t.members);
          return (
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
                    {game.solo ? (
                      t.logo ? (
                        <img
                          src={t.logo}
                          alt={t.name}
                          className="h-full w-full object-cover transition duration-500 group-hover/spotlight:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-fg/20">
                          <Gamepad2 className="h-12 w-12" />
                        </div>
                      )
                    ) : t.logo || t.roster_photo ? (
                      <img
                        src={t.logo || t.roster_photo}
                        alt={t.name}
                        className="h-full w-full object-cover transition duration-500 group-hover/spotlight:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-fg/20">
                        <Gamepad2 className="h-12 w-12" />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-3">
                    <h2 className="break-words text-base font-extrabold uppercase leading-tight tracking-tight text-fg">{t.name}</h2>

                    {game.solo ? (
                      <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-fg/40">
                        {players[0] || "Player TBA"}
                      </p>
                    ) : (
                      <ul className="mt-2 space-y-0.5">
                        {players.slice(0, 5).map((p, k) => (
                          <li key={`${p}-${k}`} className="break-words text-[11px] font-bold uppercase tracking-wide text-fg/60">
                            <span className="text-accent">·</span> {p}
                          </li>
                        ))}
                        {!players.length ? (
                          <li className="text-[10px] font-bold uppercase tracking-[0.2em] text-fg/30">Roster TBA</li>
                        ) : null}
                      </ul>
                    )}

                    <span className="mt-auto flex items-center gap-1.5 pt-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg">
                      View <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              </SpotlightCard>
            </motion.div>
          );
        })}
      </div>
    );

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Ticker text={`E-SPORTS · ${game.short.toUpperCase()}`} />
      <PublicHeader />

      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-5 sm:py-8">
        <button
          onClick={() => nav("/esports")}
          className="mb-4 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg/50 hover:text-fg"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> E-Sports
        </button>

        <div className="mb-6 grid grid-cols-[auto_1fr] items-center gap-4">
          {game.logo ? (
            <img src={game.logo} alt="" className="h-16 w-16 shrink-0 object-contain sm:h-24 sm:w-24" />
          ) : null}
          <h1 className="text-2xl font-extrabold uppercase leading-none tracking-tight text-fg sm:text-4xl">
            <RevealText text={game.name} />
          </h1>
        </div>

        {/* Search this category's teams / players. */}
        <div className="relative mb-6">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg/40" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={game.solo ? "SEARCH PLAYERS" : "SEARCH TEAMS"}
            className="w-full border-3 border-fg bg-input py-2.5 pl-9 pr-3 text-sm font-bold uppercase tracking-[0.1em] outline-none placeholder:text-fg/30 focus:border-acid"
          />
        </div>

        {teams === null ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : (
          <>
            {/* Links to the separate standings + bracket pages */}
            <div className="mb-6 flex flex-wrap gap-2">
              <button
                onClick={() => nav(`/esports/games/${gameSlug(game.name)}/standings`)}
                className="flex items-center gap-2 border-3 border-fg bg-base px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] text-fg shadow-hard-white transition active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
              >
                <Trophy className="h-4 w-4" /> Standings
              </button>
              {isChess ? null : (
                <button
                  onClick={() => nav(`/esports/games/${gameSlug(game.name)}/bracket`)}
                  className="flex items-center gap-2 border-3 border-fg bg-base px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] text-fg shadow-hard-white transition active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
                >
                  <Trophy className="h-4 w-4" /> Bracket
                </button>
              )}
            </div>

            {isMlbb ? (
              /* MLBB: pick a league, then show its teams */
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
                  const leagueTeams = entries.filter((t) => t.league === league);
                  return (
                    <section>
                      <div className="mb-4 flex items-center gap-2 border-b-3 border-fg pb-2">
                        <Users className="h-5 w-5 text-fg" />
                        <h2 className="text-lg font-extrabold uppercase tracking-[0.15em] text-fg">
                          {league} League Teams
                        </h2>
                        <span className="ml-auto text-[10px] font-bold uppercase tracking-[0.2em] text-fg/40">
                          {leagueTeams.length} teams
                        </span>
                      </div>
                      {renderTeamGrid(leagueTeams)}
                    </section>
                  );
                })()}
              </div>
            ) : (
              <section>
                <div className="mb-3 flex items-center gap-2">
                  <Users className="h-5 w-5 text-fg" />
                  <h2 className="text-sm font-extrabold uppercase tracking-[0.2em] text-fg">
                    {game.solo ? "Players" : "Teams"}
                  </h2>
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-fg/40">{entries.length}</span>
                  <span className="h-[3px] flex-1 bg-fg/20" />
                </div>
                {renderTeamGrid(entries)}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
