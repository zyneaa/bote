import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Dices, ArrowLeft } from "lucide-react";
import { api } from "../lib/api";

/**
 * Full-screen lucky spin. One back link and one button. The winner is drawn on
 * the first press (which also resets the odds server-side). Each press then
 * spins one digit: press 1 spins digit 1, press 2 digit 2, and so on, until all
 * four digits lock in and the CONGRATULATIONS reveal plays. Reels not yet spun
 * show a solid black square. No name, no border, no odds.
 */

/** Numeric part of an id (strip a leading letter prefix), padded to 4 slots. */
function reelDigits(id: string): string[] {
  const m = id.match(/(\d+)\s*$/);
  const digits = m ? m[1] : id;
  return digits.padStart(4, "0").slice(-4).split("");
}

const REELS = 4;
const PER_REEL_MS = 2000; // how long one digit spins before locking

type ReelState = "idle" | "spinning" | "locked";

export default function SpinPage() {
  const [spinning, setSpinning] = useState(false);
  const [done, setDone] = useState(false);
  const [started, setStarted] = useState(false);
  const [digits, setDigits] = useState<string[]>(["0", "0", "0", "0"]);
  const [targets, setTargets] = useState<string[]>(["0", "0", "0", "0"]);
  const [states, setStates] = useState<ReelState[]>(["idle", "idle", "idle", "idle"]);
  const [next, setNext] = useState(0); // index of the digit to spin on the next press
  const [gotWinner, setGotWinner] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [authed, setAuthed] = useState(true);
  const timers = useRef<number[]>([]);

  function clearAll() {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }
  useEffect(() => clearAll, []);

  // Spin one reel (index i) on its own, then lock it onto the target digit.
  function spinDigit(i: number, target: string) {
    setStates((s) => {
      const n = s.slice();
      n[i] = "spinning";
      return n;
    });
    timers.current.push(
      window.setTimeout(() => {
        setDigits((d) => {
          const n = d.slice();
          n[i] = target;
          return n;
        });
        setStates((s) => {
          const n = s.slice();
          n[i] = "locked";
          return n;
        });
        setSpinning(false);
        if (i === REELS - 1) {
          setDone(true);
          setNext(REELS);
        } else {
          setNext(i + 1);
        }
      }, PER_REEL_MS),
    );
  }

  // Ask the API for a winner (it reads the latest odds from the DB) and start
  // the first digit of the round.
  async function startRound() {
    try {
      const r = await api.admin.spin();
      const t = reelDigits(r.winner.student_id);
      setTargets(t);
      setGotWinner(true);
      spinDigit(0, t[0]);
    } catch (e) {
      setSpinning(false);
      setStarted(false);
      const status = (e as { status?: number }).status;
      if (status === 401) setAuthed(false);
      else setErr((e as Error).message);
    }
  }

  async function press() {
    if (spinning) return;
    clearAll();
    setErr(null);
    setSpinning(true);
    setStarted(true);

    // After a full number, the next press starts a fresh round: clear the board
    // and ask the API again so it re-reads the latest odds from the database.
    if (done) {
      setDone(false);
      setNext(0);
      setDigits(["0", "0", "0", "0"]);
      setStates(["idle", "idle", "idle", "idle"]);
      await startRound();
      return;
    }

    // First press of a round.
    if (!gotWinner) {
      await startRound();
      return;
    }

    // Later presses spin the next digit using the already-decided winner.
    if (next < REELS) {
      spinDigit(next, targets[next]);
    } else {
      setSpinning(false);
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
        <button
          onClick={press}
          disabled={spinning}
          className="flex w-full items-center justify-center gap-3 py-8 text-lg font-extrabold uppercase tracking-[0.3em] text-fg transition active:opacity-70 disabled:cursor-default sm:text-2xl"
        >
          <motion.span
            animate={spinning ? { rotate: 360 } : { rotate: 0 }}
            transition={spinning ? { repeat: Infinity, duration: 1.1, ease: "linear" } : { duration: 0.2 }}
            className="inline-flex"
          >
            <Dices className="h-7 w-7" />
          </motion.span>
          <span>SPIN</span>
        </button>
      </div>
    </div>
  );
}

/**
 * One digit cell. `idle` renders a solid black square; `spinning` scrolls a
 * column of digits downward through the window (digits enter from the top and
 * fade out the bottom) and glides smoothly to rest on the target; `locked`
 * shows the final sharp digit.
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

  // Spinning: column counts upward through 0-9 and glides to a stop on the
  // target (top row), with a soft mask fade at the window edges.
  const N = 60;
  const td = Number(target);
  const rows: string[] = [];
  for (let k = 0; k < N; k++) rows.push(String((td - k + 100) % 10));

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
