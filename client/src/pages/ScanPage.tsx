import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowRight, Hash, IdCard, KeyRound, Loader2, QrCode, Terminal } from "lucide-react";
import { api, session } from "../lib/api";
import QRScanner from "../components/QRScanner";
import { Panel, Ticker } from "../components/ui";

type Mode = "qr" | "manual";

export default function ScanPage() {
  const nav = useNavigate();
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
      nav("/vote");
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
    if (!id.trim() || !nrc.trim() || busy) return;
    finish(api.scanManual(id.trim(), nrc.trim()));
  }

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Ticker text="FRESHER WELCOME 2K26 · CAST YOUR VOTE · SECURE ID AUTH" />

      <div className="flex flex-1 items-center justify-center p-4 sm:p-6">
        <motion.div
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 24 }}
          className="w-full max-w-md"
        >
          {/* Masthead */}
          <div className="mb-6 border-3 border-white/80 bg-black p-4">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.25em] text-acid">
              <Terminal className="h-3.5 w-3.5" /> system://voting-kiosk
              <span className="ml-auto flex items-center gap-1.5 text-white/40">
                <span className="h-2 w-2 bg-acid blink" /> ONLINE
              </span>
            </div>
            <h1 className="mt-3 text-3xl font-extrabold uppercase leading-none tracking-tight sm:text-4xl">
              FRESHER
              <br />
              WELCOME<span className="text-acid">.</span>
            </h1>
            <p className="mt-2 text-xs uppercase tracking-[0.2em] text-white/50">
              authenticate to begin voting
            </p>
          </div>

          {/* Mode switch */}
          <div className="mb-3 grid grid-cols-2 gap-0 border-3 border-white/80">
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
                    ? "bg-acid text-black"
                    : "bg-black text-white/50 hover:bg-white/5"
                } ${m === "qr" ? "border-r-3 border-white/80" : ""}`}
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
                  <p className="mt-3 text-center text-[10px] uppercase tracking-[0.2em] text-white/40">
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
                    <span className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.25em] text-acid">
                      <IdCard className="h-3.5 w-3.5" /> Student ID
                    </span>
                    <input
                      value={id}
                      onChange={(e) => setId(e.target.value)}
                      placeholder="6876"
                      inputMode="numeric"
                      autoComplete="off"
                      autoFocus
                      className="w-full border-3 border-white/80 bg-black px-3 py-3 text-lg font-bold outline-none placeholder:text-white/20 focus:border-acid focus:shadow-hard-acid"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.25em] text-acid">
                      <Hash className="h-3.5 w-3.5" /> NRC
                    </span>
                    <input
                      value={nrc}
                      onChange={(e) => setNrc(e.target.value)}
                      placeholder="9/Pa Ka Kha(N)062526"
                      autoComplete="off"
                      spellCheck={false}
                      className="w-full border-3 border-white/80 bg-black px-3 py-3 font-mono text-base outline-none placeholder:text-white/20 focus:border-acid focus:shadow-hard-acid"
                    />
                  </label>
                  <button
                    disabled={busy || !id.trim() || !nrc.trim()}
                    className="flex w-full items-center justify-center gap-2 border-3 border-black bg-acid py-3 text-sm font-extrabold uppercase tracking-[0.2em] text-black shadow-hard-white transition active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-40"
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

          <p className="mt-4 text-center text-[10px] uppercase tracking-[0.25em] text-white/25">
            only student id + nrc are used
          </p>
        </motion.div>
      </div>
    </div>
  );
}
