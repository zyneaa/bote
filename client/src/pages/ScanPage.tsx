import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ArrowRight, Hash, IdCard, KeyRound, Loader2, QrCode } from "lucide-react";
import { api, session } from "../lib/api";
import QRScanner from "../components/QRScanner";
import { Panel, Ticker } from "../components/ui";

type Mode = "qr" | "manual";

/** Only the serial number part of the NRC is used: the digits after "(N)". */
const normalizeNRC = (v: string) => {
  const afterParen = v.includes(")") ? v.slice(v.lastIndexOf(")") + 1) : v;
  return afterParen.replace(/\D+/g, "");
};

export default function ScanPage() {
  const nav = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<Mode>("qr");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [id, setId] = useState("");
  const [nrc, setNrc] = useState("");

  useEffect(() => {
    if (session.voterToken()) nav("/vote", { replace: true });
  }, [nav]);

  async function finish(p: Promise<{ token: string }>) {
    setBusy(true);
    setError(null);
    try {
      const res = await p;
      session.setVoter(res.token);
      const from = (location.state as { from?: string } | null)?.from;
      nav(from || "/vote", { replace: true });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  function onScanned(raw: string) {
    if (raw.includes(";")) return finish(api.scan(raw));
    setError("QR INVALID — expected id;name;nrc");
  }

  function manualSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanID = id.replace(/\s+/g, "");
    const cleanNRC = normalizeNRC(nrc);
    if (!cleanID || !cleanNRC || busy) return;
    finish(api.scanManual(cleanID, cleanNRC));
  }

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Ticker text="FRESHER WELCOME 2K26 · CAST YOUR VOTE · SECURE ID AUTH" />

      <div className="mx-auto w-full max-w-md px-4 pt-4 sm:px-6 sm:pt-6">
        <button
          onClick={() => nav("/", { state: undefined })}
          className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg/50 hover:text-fg"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </button>
      </div>

      <div className="flex flex-1 items-center justify-center p-4 sm:p-6">
        <motion.div
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 24 }}
          className="w-full max-w-md"
        >
          {/* Masthead */}
          <div className="mb-6 border-3 border-fg bg-fg p-4 text-white">
            <div className="flex items-stretch gap-4">
              <img src="/logo.png" alt="University logo" className="h-16 w-16 shrink-0 self-stretch object-contain sm:h-20 sm:w-20" />
              <div className="flex flex-1 flex-col justify-center gap-1.5">
                <h1 className="text-xl font-extrabold uppercase leading-none tracking-tight text-white sm:text-2xl">
                  FRESHER WELCOME<span className="text-white">.</span>
                </h1>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-white">
                  2026-2027
                </p>
              </div>
            </div>
            <p className="mt-2 text-xs uppercase tracking-[0.2em] text-white/70">
              university of computer studies, mandalay
            </p>
          </div>

          {/* Mode switch */}
          <div className="mb-3 grid grid-cols-2 gap-0 border-3 border-fg">
            {([
              ["qr", "SCAN QR", QrCode],
              ["manual", "MANUAL", KeyRound],
            ] as const).map(([m, label, Icon]) => (
              <button
                key={m}
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 py-3 text-xs font-extrabold uppercase tracking-[0.2em] transition ${
                  mode === m
                    ? "bg-acid text-fg"
                    : "bg-base text-fg/50 hover:bg-fg/5"
                } ${m === "qr" ? "border-r-3 border-fg" : ""}`}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>

          <Panel className="p-4">
            <AnimatePresence mode="wait">
              {mode === "qr" ? (
                <motion.div key="qr" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <QRScanner onResult={onScanned} disabled={busy} />
                  <p className="mt-3 text-center text-[10px] uppercase tracking-[0.2em] text-fg">
                    point camera at the qr on your id card
                  </p>
                </motion.div>
              ) : (
                <motion.form
                  key="manual"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onSubmit={manualSubmit}
                  className="space-y-4"
                >
                  <label className="block">
                    <span className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.25em] text-fg">
                      <IdCard className="h-3.5 w-3.5" /> Student ID
                    </span>
                    <input
                      value={id}
                      onChange={(e) => setId(e.target.value)}
                      placeholder="Enter student ID"
                      inputMode="numeric"
                      autoComplete="off"
                      autoFocus
                      className="w-full border-3 border-fg bg-base px-3 py-3 text-base text-fg outline-none transition-[box-shadow,border-color] duration-150 ease-out placeholder:text-fg/20 focus:border-acid focus:shadow-hard-acid"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.25em] text-fg">
                      <Hash className="h-3.5 w-3.5" /> NRC number
                    </span>
                    <input
                      value={nrc}
                      onChange={(e) => setNrc(normalizeNRC(e.target.value))}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      placeholder="Enter NRC number"
                      autoComplete="off"
                      spellCheck={false}
                      className="w-full border-3 border-fg bg-base px-3 py-3 font-mono text-base text-fg outline-none transition-[box-shadow,border-color] duration-150 ease-out placeholder:text-fg/20 focus:border-acid focus:shadow-hard-acid"
                    />
                  </label>
                  <button
                    disabled={busy || !id.replace(/\s+/g, "") || !normalizeNRC(nrc)}
                    className="flex w-full items-center justify-center gap-2 border-3 border-fg bg-acid py-3 text-sm font-extrabold uppercase tracking-[0.2em] text-fg shadow-hard-white transition active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-40"
                  >
                    {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowRight className="h-5 w-5" />}
                    {busy ? "VERIFYING" : "AUTHENTICATE"}
                  </button>
                </motion.form>
              )}
            </AnimatePresence>

            {error && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="mt-3 flex items-start gap-2 border-3 border-danger bg-danger/10 px-3 py-2 text-xs font-bold uppercase tracking-wider text-danger"
              >
                <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
              </motion.div>
            )}
          </Panel>

          <p className="mt-4 text-center text-[10px] uppercase tracking-[0.25em] text-fg">
            only student id + nrc are used
          </p>
        </motion.div>
      </div>
    </div>
  );
}
