import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Dices, Loader2, ArrowLeft } from "lucide-react";
import { api, type SpinWinner } from "../lib/api";

/**
 * Full-screen lucky spin. A back button and one big spin button; pressing it
 * hides the button and flips rapidly through random MKPT numbers before landing
 * on the winner. Odds are never shown here.
 */

/** Show only the numeric part of an id (strip a leading letter prefix). */
function displayId(id: string): string {
  const m = id.match(/(\d+)\s*$/);
  return m ? m[1] : id;
}

export default function SpinPage() {
  const [pool, setPool] = useState<SpinWinner[]>([]);
  const [winner, setWinner] = useState<SpinWinner | null>(null);
  const [display, setDisplay] = useState<SpinWinner | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [authed, setAuthed] = useState(true);
  const timers = useRef<number[]>([]);

  function clearTimers() {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }
  useEffect(() => clearTimers, []);

  // Fast flip: ~40ms per frame, decelerating only in the final stretch.
  function animate(list: SpinWinner[], win: SpinWinner) {
    clearTimers();
    setWinner(null);
    const order = list.length ? list : [win];
    const frames = 55;
    let delay = 38;

    for (let i = 0; i < frames; i++) {
      const isLast = i === frames - 1;
      const pick = isLast ? win : order[Math.floor(Math.random() * order.length)];
      timers.current.push(
        window.setTimeout(() => {
          setDisplay(pick);
          if (isLast) {
            setWinner(win);
            setDisplay(win);
            setSpinning(false);
          }
        }, delay),
      );
      // Hold the fast rate, then ease out over the last ~14 frames.
      if (i > frames - 14) delay += 20 + (i - (frames - 14)) * 26;
    }
  }

  async function spin() {
    if (spinning) return;
    clearTimers();
    setErr(null);
    setSpinning(true);
    try {
      const r = await api.admin.spin();
      setPool(r.pool);
      animate(r.pool, r.winner);
    } catch (e) {
      setSpinning(false);
      const status = (e as { status?: number }).status;
      if (status === 401) setAuthed(false);
      else setErr((e as Error).message);
    }
  }

  const eligibleCount = useMemo(() => pool.filter((p) => p.odds > 0).length, [pool]);

  if (!authed) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-fg/50">Admin sign-in required</p>
        <a
          href="/admin"
          className="border-3 border-fg bg-acid px-4 py-2 text-xs font-extrabold uppercase tracking-[0.2em] text-fg"
        >
          Go to admin
        </a>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] flex-col">
      {/* Back button only, top-left */}
      <div className="p-4">
        <a
          href="/admin"
          className="inline-flex items-center gap-1.5 border-3 border-fg/80 px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-fg/70 hover:border-fg"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </a>
      </div>

      {/* Slot */}
      <div className="flex flex-1 items-center justify-center px-4">
        <div className="flex min-h-[220px] w-full max-w-3xl items-center justify-center border-3 border-fg bg-base">
          {display ? (
            <motion.div
              key={spinning ? `${display.student_id}-${Math.random()}` : "win"}
              initial={{ rotateX: 90, opacity: 0 }}
              animate={{ rotateX: 0, opacity: 1 }}
              transition={{ duration: spinning ? 0.03 : 0.3, ease: "easeOut" }}
              style={{ transformPerspective: 900 }}
              className="px-6 text-center"
            >
              <p className={`font-mono text-6xl font-extrabold tracking-tight sm:text-8xl ${winner ? "text-accent" : "text-fg/70"}`}>
                {displayId(display.student_id)}
              </p>
              <p className={`mt-2 text-base font-bold uppercase tracking-[0.25em] ${winner ? "text-accent" : "text-fg/40"}`}>
                {display.name}
              </p>
            </motion.div>
          ) : (
            <p className="text-lg font-extrabold uppercase tracking-[0.4em] text-fg/25">READY</p>
          )}
        </div>
      </div>

      {err && (
        <p className="mx-4 mb-2 border-3 border-danger bg-danger/10 px-3 py-2 text-center text-xs font-bold uppercase text-danger">
          {err}
        </p>
      )}

      {/* Big spin button — hidden while spinning */}
      <div className="p-4">
        {spinning ? (
          <div className="flex items-center justify-center gap-2 border-3 border-fg/30 py-6 text-sm font-extrabold uppercase tracking-[0.3em] text-fg/30">
            <Loader2 className="h-5 w-5 animate-spin" /> SPINNING…
          </div>
        ) : (
          <button
            onClick={spin}
            className="flex w-full items-center justify-center gap-3 border-3 border-fg bg-acid py-8 text-lg font-extrabold uppercase tracking-[0.3em] text-fg shadow-hard-white transition active:translate-x-1 active:translate-y-1 active:shadow-none sm:text-2xl"
          >
            <Dices className="h-7 w-7" /> SPIN
          </button>
        )}
        {!spinning && pool.length > 0 && (
          <p className="mt-2 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-fg/30">
            {eligibleCount} in the pool
          </p>
        )}
      </div>
    </div>
  );
}
