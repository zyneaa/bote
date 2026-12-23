import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Dices, ArrowLeft } from "lucide-react";
import { api, type SpinWinner } from "../lib/api";

/**
 * Full-screen lucky spin. A back button and one big spin button; pressing it
 * hides the button and runs a 4-digit slot. Reels are handled strictly one at a
 * time, 2s each (8s total): the active reel rolls digits fast with a blur, then
 * locks onto the winner's digit; reels that have not started yet show a solid
 * black square. No name, no border. A subtle CONGRATULATIONS plays at the end.
 */

/** Numeric part of an id (strip a leading letter prefix), padded to 4 slots. */
function reelDigits(id: string): string[] {
  const m = id.match(/(\d+)\s*$/);
  const digits = m ? m[1] : id;
  return digits.padStart(4, "0").slice(-4).split("");
}

const REELS = 4;
const PER_REEL_MS = 2000; // each digit's spin window

type ReelState = "idle" | "spinning" | "locked";

export default function SpinPage() {
  const [spinning, setSpinning] = useState(false);
  const [done, setDone] = useState(false);
  const [digits, setDigits] = useState<string[]>(["0", "0", "0", "0"]);
  const [targets, setTargets] = useState<string[]>(["0", "0", "0", "0"]);
  const [states, setStates] = useState<ReelState[]>(["idle", "idle", "idle", "idle"]);
  const [err, setErr] = useState<string | null>(null);
  const [authed, setAuthed] = useState(true);
  const timers = useRef<number[]>([]);

  function clearAll() {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }
  useEffect(() => clearAll, []);

  function runSpin(win: SpinWinner) {
    clearAll();
    const target = reelDigits(win.student_id);
    setDone(false);
    setDigits(["0", "0", "0", "0"]);
    setTargets(target);
    setStates(["idle", "idle", "idle", "idle"]);

    // Start each reel 2s apart; a reel only begins after the previous locks.
    for (let i = 0; i < REELS; i++) {
      timers.current.push(
        window.setTimeout(() => {
          setStates((s) => {
            const n = s.slice();
            n[i] = "spinning";
            return n;
          });
          // Lock this reel when its 2s window ends.
          timers.current.push(
            window.setTimeout(() => {
              setDigits((d) => {
                const n = d.slice();
                n[i] = target[i];
                return n;
              });
              setStates((s) => {
                const n = s.slice();
                n[i] = "locked";
                return n;
              });
            }, PER_REEL_MS),
          );
        }, i * PER_REEL_MS),
      );
    }
    // All reels finish at REELS * PER_REEL_MS; reveal the congratulation.
    timers.current.push(
      window.setTimeout(() => {
        setSpinning(false);
        setDone(true);
      }, REELS * PER_REEL_MS + 250),
    );
  }

  async function spin() {
    if (spinning) return;
    clearAll();
    setErr(null);
    setDone(false);
    setSpinning(true);
    try {
      const r = await api.admin.spin();
      runSpin(r.winner);
    } catch (e) {
      setSpinning(false);
      const status = (e as { status?: number }).status;
      if (status === 401) setAuthed(false);
      else setErr((e as Error).message);
    }
  }

  if (!authed) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-fg/50">Admin sign-in required</p>
        <a href="/admin" className="border-3 border-fg bg-acid px-4 py-2 text-xs font-extrabold uppercase tracking-[0.2em] text-fg">
          Go to admin
        </a>
      </div>
    );
  }

  const started = spinning || done;

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <div className="p-4">
        <a
          href="/admin"
          className="inline-flex items-center gap-1.5 px-1 py-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-fg/50 hover:text-fg"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </a>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-4">
        {started ? (
          <>
            <div className="flex items-center justify-center gap-2 sm:gap-4">
              {states.map((st, i) => (
                <Reel key={i} digit={digits[i]} target={targets[i]} state={st} win={done} />
              ))}
            </div>

            <motion.p
              initial={{ opacity: 0, y: 10, letterSpacing: "0.5em" }}
              animate={done ? { opacity: 1, y: 0, letterSpacing: "0.25em" } : { opacity: 0, y: 10 }}
              transition={{ duration: 0.6, ease: "easeOut", delay: 0.1 }}
              className="mt-10 text-center text-2xl font-extrabold uppercase text-accent sm:text-5xl"
            >
              Congratulations
            </motion.p>
          </>
        ) : (
          <p className="text-lg font-extrabold uppercase tracking-[0.4em] text-fg/25">READY</p>
        )}
      </div>

      {err && <p className="mx-4 mb-2 text-center text-xs font-bold uppercase text-danger">{err}</p>}

      <div className="p-4">
        {!spinning && (
          <button
            onClick={spin}
            className="flex w-full items-center justify-center gap-3 py-8 text-lg font-extrabold uppercase tracking-[0.3em] text-fg transition active:opacity-70 sm:text-2xl"
          >
            <Dices className="h-7 w-7" /> SPIN
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * One digit cell. `idle` renders a solid black square; `spinning` scrolls a
 * vertical column of digits downward through the window, decelerating (easeOut)
 * as it lands on the target, with soft fading at the window edges (no hard
 * clip); `locked` shows the final sharp digit.
 */
function Reel({
  digit,
  target,
  state,
  win,
}: {
  digit: string;
  target: string;
  state: ReelState;
  win: boolean;
}) {
  const FONT = "clamp(3.5rem, 20vw, 10rem)";

  if (state === "idle") {
    return <span className="block bg-fg" style={{ width: "0.62em", height: "0.95em", fontSize: FONT }} />;
  }

  // Locked: a single, sharp, centered digit.
  if (state === "locked") {
    return (
      <span
        className={`block font-mono font-extrabold leading-none tracking-tight ${
          win ? "text-accent" : "text-fg"
        }`}
        style={{ fontSize: FONT }}
      >
        {digit}
      </span>
    );
  }

  // Spinning: a column counts upward through 0-9 repeatedly (so the slow-down
  // reads as a real counter, not random jumps) and glides to a stop on the
  // target, which sits at the top row. One continuous deceleration, soft mask
  // fade at the window edges.
  const N = 60;
  const td = Number(target);
  const rows: string[] = [];
  // Fill with an ascending 0..9 cycle ending exactly on the target at row 0.
  // The reel enters rows from the top in decreasing k (row N-1 first, row 0
  // last), so row k = (target - k) % 10 makes the visible count rise 0,1,2,... 
  // and land on the target.
  for (let k = 0; k < N; k++) rows.push(String((td - k + 100) % 10));

  // y as a % of the column height. Row k is centered at -k*(100/N)%.
  const yAt = (k: number) => `-${(k * 100) / N}%`;
  const start = N - 1;

  return (
    <div
      className="relative overflow-hidden"
      style={{
        width: "0.62em",
        height: "1em",
        fontSize: FONT,
        WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, #000 22%, #000 78%, transparent 100%)",
        maskImage: "linear-gradient(to bottom, transparent 0%, #000 22%, #000 78%, transparent 100%)",
      }}
    >
      <motion.div
        className="absolute inset-x-0 top-0 flex flex-col items-center"
        initial={{ y: yAt(start) }}
        animate={{ y: yAt(0) }}
        transition={{ duration: 1.85, ease: [0.16, 0.84, 0.24, 1] }}
      >
        {rows.map((d, k) => (
          <span
            key={k}
            className="flex items-center justify-center font-mono font-extrabold leading-none tracking-tight text-fg"
            style={{ height: "1em" }}
          >
            {d}
          </span>
        ))}
      </motion.div>
    </div>
  );
}
