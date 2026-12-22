import { motion } from "framer-motion";
import type { Standing } from "../lib/api";

/** One standings table. When `onOpenTeam` is given, team names link to profiles. */
export function StandingsTable({
  rows,
  teamLabel = "Team",
  onOpenTeam,
}: {
  rows: Standing[];
  teamLabel?: string;
  onOpenTeam?: (team: string) => void;
}) {
  return (
    <div className="overflow-x-auto border-3 border-fg bg-base">
      <table className="w-full min-w-[480px] border-collapse text-left">
        <thead>
          <tr className="border-b-3 border-fg bg-fg text-white">
            <th className="px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em]">#</th>
            <th className="px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em]">{teamLabel}</th>
            <th className="px-3 py-2 text-center text-[10px] font-extrabold uppercase tracking-[0.15em]">P</th>
            <th className="px-3 py-2 text-center text-[10px] font-extrabold uppercase tracking-[0.15em]">W</th>
            <th className="px-3 py-2 text-center text-[10px] font-extrabold uppercase tracking-[0.15em]">L</th>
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
              <td className="px-3 py-2 text-center text-sm tabular-nums text-fg/70">{r.played}</td>
              <td className="px-3 py-2 text-center text-sm tabular-nums text-accent">{r.won}</td>
              <td className="px-3 py-2 text-center text-sm tabular-nums text-fg/70">{r.lost}</td>
              <td className="px-3 py-2 text-center text-sm font-extrabold tabular-nums text-fg">{r.points}</td>
            </motion.tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
