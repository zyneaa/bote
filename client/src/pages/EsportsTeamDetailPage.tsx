import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Gamepad2, Loader2, Trophy } from "lucide-react";
import { api, ESPORTS_GAMES, type EsportsTeam, type Standing } from "../lib/api";
import { PublicHeader } from "../components/PublicHeader";
import { SpotlightCard } from "../components/Aceternity";
import { ImageLightbox } from "../components/CandidateLightbox";
import { RoleIcon } from "../components/RoleIcon";
import { Ticker, EliminatedBanner } from "../components/ui";
import { gameSlug } from "./EsportsGamePage";

export default function EsportsTeamDetailPage() {
  const nav = useNavigate();
  const { id } = useParams();
  const [team, setTeam] = useState<EsportsTeam | null | undefined>(undefined);
  const [teams, setTeams] = useState<EsportsTeam[]>([]);
  const [standings, setStandings] = useState<Standing[]>([]);
  const [zoom, setZoom] = useState<string | null>(null);

  useEffect(() => {
    api
      .showcase()
      .then((s) => {
        setTeam(s.esports_teams.find((t) => t.id === id) ?? null);
        setTeams(s.esports_teams);
        setStandings(s.standings);
      })
      .catch(() => setTeam(null));
  }, [id]);

  if (team === undefined) {
    return (
      <div className="flex h-[100dvh] items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin" />
      </div>
    );
  }
  if (team === null) {
    return (
      <div className="flex min-h-[100dvh] flex-col">
        <PublicHeader />
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-fg/40">Team not found</p>
          <button onClick={() => nav("/esports/teams")} className="border-3 border-fg bg-acid px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] text-fg">
            Back to teams
          </button>
        </div>
      </div>
    );
  }

  const solo = ESPORTS_GAMES.find((g) => g.name === team.game)?.solo ?? false;
  const isChess = team.game === "Magic Chess: Go Go";
  const isMlbb = team.game === "Mobile Legends: Bang Bang";

  if (isChess) {
    return <ChessPlayerProfile team={team} standings={standings} zoom={zoom} setZoom={setZoom} />;
  }
  if (team.game === "eFootball") {
    return <EfootballPlayerProfile team={team} standings={standings} zoom={zoom} setZoom={setZoom} />;
  }

  // MLBB: the two lowest-ranked teams in the same league are eliminated.
  let eliminated = false;
  if (isMlbb) {
    const league = teams
      .filter((t) => t.active && t.game === team.game && t.league === team.league)
      .sort((a, b) => b.points - a.points || b.won - a.won || a.name.localeCompare(b.name));
    const rank = league.findIndex((t) => t.id === team.id);
    eliminated = rank >= league.length - 2;
  }

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Ticker text={`E-SPORTS · ${team.name.toUpperCase()}`} />
      <PublicHeader />

      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-5 sm:py-8">
        <button
          onClick={() => nav(`/esports/games/${gameSlug(team.game)}`)}
          className="mb-4 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg/50 hover:text-fg"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {ESPORTS_GAMES.find((g) => g.name === team.game)?.short ?? "E-Sports"}
        </button>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: "easeOut" }}>
          {/* Roster photo (landscape) — teams only, not solo players */}
          {!solo && team.roster_photo ? (
            <div className="mb-6">
              <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.3em] text-fg/40">Team roster photo</p>
              <SpotlightCard className="border-3 border-fg bg-edge">
                <button type="button" onClick={() => setZoom(team.roster_photo)} className="block w-full" aria-label="Zoom roster photo">
                  <img src={team.roster_photo} alt={`${team.name} roster`} className="aspect-video w-full object-cover" />
                </button>
              </SpotlightCard>
            </div>
          ) : null}

          <div className="grid grid-cols-[auto_1fr] items-start gap-4 sm:gap-6">
            {/* Logo (left) */}
            <div>
              <button
                type="button"
                onClick={() => team.logo && setZoom(team.logo)}
                className="relative block aspect-square w-28 bg-edge sm:w-40"
                aria-label="Zoom logo"
              >
                {team.logo ? (
                  <img src={team.logo} alt={team.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-fg/20">
                    <Gamepad2 className="h-10 w-10" />
                  </div>
                )}
              </button>
            </div>

            {/* All text (right) */}
            <div className="min-w-0 text-right">
              <h1 className="text-3xl font-extrabold uppercase leading-tight tracking-tight text-fg sm:text-4xl">{team.name}</h1>

              {team.players?.length ? (
                <ul className="mt-3 space-y-3">
                  {team.players.map((p, i) => (
                    <li key={`${p.name}-${i}`} className="flex flex-col items-end">
                      {p.role ? (
                        <span className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.25em] text-fg/50">
                          <RoleIcon role={p.role} className="h-3.5 w-3.5" />
                          {p.role}
                        </span>
                      ) : null}
                      <span className="flex items-baseline gap-1 text-base font-extrabold uppercase leading-tight tracking-tight text-fg">
                        {p.name || team.name} <span className="text-fg">.</span>
                      </span>
                      {p.real_name ? (
                        <span className="text-xs font-bold uppercase tracking-tight text-fg/70">{p.real_name}</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}

              {/* W / L / Pts under the team name */}
              <div className="mt-3 flex items-center justify-end gap-4">
                {[
                  { label: "W", value: team.won, color: "text-green-600" },
                  { label: "L", value: team.lost, color: "text-danger" },
                  { label: "Pts", value: team.points, color: "text-fg" },
                ].map((s) => (
                  <div key={s.label} className="flex flex-col items-center">
                    <span className={`text-sm font-extrabold leading-none tabular-nums ${s.color}`}>{s.value}</span>
                    <span className={`mt-0.5 text-[8px] font-bold uppercase tracking-[0.15em] ${s.color}`}>{s.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {team.game ? (
            <p className="mt-6 flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-fg/50">
              <Gamepad2 className="h-3.5 w-3.5" /> {team.game}
            </p>
          ) : null}

          {eliminated ? (
            <EliminatedBanner className="mt-6" />
          ) : null}
        </motion.div>
      </div>

      <ImageLightbox src={zoom} alt={team.name} onClose={() => setZoom(null)} />
    </div>
  );
}

/* ---------- generic per-player standings table (P / W / L / Pts) ---------- */

/** One rows-per-player standings table showing played/won/lost/points. */
function PlayerProfileTable({ row }: { row: Standing | null }) {
  const heads = ["P", "W", "L", "Pts"];
  const cells = row ? [row.played, row.won, row.lost] : ["—", "—", "—"];
  return (
    <div className="overflow-x-auto border-3 border-fg bg-base">
      <table className="w-full min-w-[420px] border-collapse text-left">
        <thead>
          <tr className="border-b-3 border-fg bg-fg text-white">
            {heads.map((h) => (
              <th key={h} className="px-3 py-2 text-center text-[10px] font-extrabold uppercase tracking-[0.15em]">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="px-3 py-2 text-center text-sm tabular-nums text-fg/70">{cells[0]}</td>
            <td className="px-3 py-2 text-center text-sm tabular-nums text-fg/70">{cells[1]}</td>
            <td className="px-3 py-2 text-center text-sm tabular-nums text-fg/70">{cells[2]}</td>
            <td className="px-3 py-2 text-center text-sm font-extrabold tabular-nums text-fg">{row?.points ?? "—"}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/* ---------- eFootball player profile ---------- */

function EfootballPlayerProfile({
  team,
  standings,
  zoom,
  setZoom,
}: {
  team: EsportsTeam;
  standings: Standing[];
  zoom: string | null;
  setZoom: (s: string | null) => void;
}) {
  const nav = useNavigate();

  const members = team.members
    .split(/[\n,]/)
    .map((m) => m.trim())
    .filter(Boolean);
  const ingameName = team.name;
  const realName = members[0] || "";

  const mine = standings.filter((s) => s.game === team.game && s.team.toLowerCase() === ingameName.toLowerCase());
  const groupA = mine.find((s) => s.stage === "A") ?? null;
  const groupB = mine.find((s) => s.stage === "B") ?? null;

  // The bottom-ranked player of a group is eliminated (red banner), mirroring
  // MLBB/MGCC. Bottom = lowest points, then fewest wins, then name.
  const isBottomOf = (stage: string): boolean => {
    const group = standings
      .filter((s) => s.game === team.game && (s.stage || "A") === stage)
      .sort((a, b) => b.points - a.points || b.won - a.won || a.team.localeCompare(b.team));
    if (group.length < 2) return false;
    return group[group.length - 1].team.toLowerCase() === ingameName.toLowerCase();
  };
  const eliminated =
    (groupA ? isBottomOf("A") : false) || (groupB ? isBottomOf("B") : false);

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Ticker text={`E-SPORTS · ${team.name.toUpperCase()}`} />
      <PublicHeader />

      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-5 sm:py-8">
        <button
          onClick={() => nav(`/esports/games/${gameSlug(team.game)}`)}
          className="mb-4 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg/50 hover:text-fg"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {ESPORTS_GAMES.find((g) => g.name === team.game)?.short ?? "E-Sports"}
        </button>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: "easeOut" }}>
          {/* Portrait two-column grid: photo left, name + player name right */}
          <div className="grid grid-cols-[auto_1fr] items-center gap-4 sm:gap-6">
            <div>
              <button
                type="button"
                onClick={() => team.logo && setZoom(team.logo)}
                className="relative block aspect-[3/4] w-32 bg-edge sm:w-48"
                aria-label="Zoom player photo"
              >
                {team.logo ? (
                  <img src={team.logo} alt={ingameName} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-fg/20">
                    <Gamepad2 className="h-10 w-10" />
                  </div>
                )}
              </button>
            </div>

            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold uppercase leading-tight tracking-tight text-fg sm:text-3xl">{ingameName}</h1>

              <div className="mt-3 space-y-1.5">
                {realName ? (
                  <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-fg/50">{realName}</p>
                ) : null}
                {team.semester ? (
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-fg">
                    Semester: <span className="text-fg">{team.semester}</span>
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          {/* Standings: Group A + Group B — only groups the player actually has. */}
          <div className="mt-8 space-y-8">
            {([
              { key: "A", label: "Group A", row: groupA },
              { key: "B", label: "Group B", row: groupB },
            ] as const)
              .filter((stg) => stg.row)
              .map((stg) => (
                <section key={stg.key}>
                  <div className="mb-4 flex items-center gap-2 border-b-3 border-fg pb-2">
                    <Trophy className="h-5 w-5 text-fg" />
                    <h2 className="text-lg font-extrabold uppercase tracking-[0.15em] text-fg">{stg.label}</h2>
                  </div>
                  <PlayerProfileTable row={stg.row} />
                </section>
              ))}
            {!groupA && !groupB ? (
              <p className="border-3 border-dashed border-fg/20 py-6 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-fg/30">
                No standings yet
              </p>
            ) : null}
          </div>

          {eliminated ? <EliminatedBanner className="mt-6" /> : null}
        </motion.div>
      </div>

      <ImageLightbox src={zoom} alt={ingameName} onClose={() => setZoom(null)} />
    </div>
  );
}

/* ---------- Magic Chess: Go Go player profile ---------- */

/** One rows-per-player standings table for the Magic Chess profile: per-game
 * scores and points, taken from the player's own standing row. */
function ChessProfileTable({ row }: { row: Standing | null }) {
  const heads = ["Game-1", "Game-2", "Game-3", "Pts"];
  const cells = row ? [row.game1, row.game2, row.game3] : ["—", "—", "—"];
  return (
    <div className="overflow-x-auto border-3 border-fg bg-base">
      <table className="w-full min-w-[420px] border-collapse text-left">
        <thead>
          <tr className="border-b-3 border-fg bg-fg text-white">
            {heads.map((h) => (
              <th key={h} className="px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em]">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="px-3 py-2 text-center text-sm tabular-nums text-fg/70">{cells[0]}</td>
            <td className="px-3 py-2 text-center text-sm tabular-nums text-fg/70">{cells[1]}</td>
            <td className="px-3 py-2 text-center text-sm tabular-nums text-fg/70">{cells[2]}</td>
            <td className="px-3 py-2 text-center text-sm font-extrabold tabular-nums text-fg">{row?.points ?? "—"}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function ChessPlayerProfile({
  team,
  standings,
  zoom,
  setZoom,
}: {
  team: EsportsTeam;
  standings: Standing[];
  zoom: string | null;
  setZoom: (s: string | null) => void;
}) {
  const nav = useNavigate();

  const members = team.members
    .split(/[\n,]/)
    .map((m) => m.trim())
    .filter(Boolean);
  const ingameName = team.name;
  const realName = members[0] || "";

  // Match standings rows to this player by in-game name. The group-stage row can
  // sit in either Group A or Group B; the final row uses stage "final".
  const mine = standings.filter((s) => s.game === team.game && s.team.toLowerCase() === ingameName.toLowerCase());
  const groupRow = mine.find((s) => s.stage === "A" || s.stage === "B") ?? null;
  const finalRow = mine.find((s) => s.stage === "final") ?? null;

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Ticker text={`E-SPORTS · ${team.name.toUpperCase()}`} />
      <PublicHeader />

      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-5 sm:py-8">
        <button
          onClick={() => nav(`/esports/games/${gameSlug(team.game)}`)}
          className="mb-4 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg/50 hover:text-fg"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {ESPORTS_GAMES.find((g) => g.name === team.game)?.short ?? "E-Sports"}
        </button>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: "easeOut" }}>
          {/* Portrait two-column grid: photo left, name + player name right */}
          <div className="grid grid-cols-[auto_1fr] items-center gap-4 sm:gap-6">
            <div>
              <button
                type="button"
                onClick={() => team.logo && setZoom(team.logo)}
                className="relative block aspect-[3/4] w-32 bg-edge sm:w-48"
                aria-label="Zoom player photo"
              >
                {team.logo ? (
                  <img src={team.logo} alt={ingameName} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-fg/20">
                    <Gamepad2 className="h-10 w-10" />
                  </div>
                )}
              </button>
            </div>

            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold uppercase leading-tight tracking-tight text-fg sm:text-3xl">{ingameName}</h1>

              <div className="mt-3 space-y-1.5">
                {realName ? (
                  <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-fg/50">{realName}</p>
                ) : null}
                {team.semester ? (
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-fg">
                    Semester: <span className="text-fg">{team.semester}</span>
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          {/* Standings: Group Stage + Final */}
          <div className="mt-8 space-y-8">
            <section>
              <div className="mb-4 flex items-center gap-2 border-b-3 border-fg pb-2">
                <Trophy className="h-5 w-5 text-fg" />
                <h2 className="text-lg font-extrabold uppercase tracking-[0.15em] text-fg">Group Stage</h2>
              </div>
              {groupRow ? (
                <ChessProfileTable row={groupRow} />
              ) : (
                <p className="border-3 border-dashed border-fg/20 py-6 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-fg/30">
                  No standings yet
                </p>
              )}
            </section>

            <section>
              <div className="mb-4 flex items-center gap-2 border-b-3 border-fg pb-2">
                <Trophy className="h-5 w-5 text-fg" />
                <h2 className="text-lg font-extrabold uppercase tracking-[0.15em] text-fg">Final</h2>
              </div>
              {finalRow ? (
                <ChessProfileTable row={finalRow} />
              ) : (
                <EliminatedBanner />
              )}
            </section>
          </div>
        </motion.div>
      </div>

      <ImageLightbox src={zoom} alt={ingameName} onClose={() => setZoom(null)} />
    </div>
  );
}
