import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Loader2,
  LogOut,
  Lock,
  LockOpen,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  Upload,
  UserPlus,
  Users,
  ImageIcon,
  DatabaseZap,
  ChevronLeft,
  KeyRound,
  Settings2,
  ScrollText,
  ChevronRight,
  X,
  Check,
} from "lucide-react";
import {
  api,
  categoryMeta,
  ROLE_ORDER,
  session,
  type AdminOverview,
  type Candidate,
  type Category,
  type Performance,
  type ResultRow,
  type Voter,
  type VoterVote,
} from "../lib/api";
import { Panel, Ticker } from "../components/ui";
import { Crown } from "../components/Crown";
import AdminLogs from "./AdminLogs";

type Tab = "console" | "results" | "entries" | "voters" | "logs";

export default function AdminPage() {
  const [authed, setAuthed] = useState(!!session.adminToken());
  if (!authed) return <Login onDone={() => setAuthed(true)} />;
  return (
    <Dashboard
      onLogout={() => {
        session.clearAdmin();
        setAuthed(false);
      }}
    />
  );
}

function Login({ onDone }: { onDone: () => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.admin.login(username, password);
      session.setAdmin(res.token);
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Ticker text="ADMIN CONSOLE · RESTRICTED ACCESS" />
      <div className="flex flex-1 items-center justify-center p-4 sm:p-6">
        <motion.form
          onSubmit={submit}
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="w-full max-w-sm border-3 border-white/80 bg-black p-6"
        >
          <div className="mb-6 flex items-center gap-3 border-b-3 border-white/20 pb-4">
            <div className="flex h-11 w-11 items-center justify-center border-3 border-acid bg-acid">
              <Shield className="h-5 w-5 text-black" strokeWidth={2.5} />
            </div>
            <div>
              <h1 className="text-lg font-extrabold uppercase tracking-tight">Admin</h1>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">sign in required</p>
            </div>
          </div>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="USERNAME"
            autoFocus
            className="mb-3 w-full border-3 border-white/80 bg-black px-3 py-2.5 text-sm font-bold uppercase outline-none placeholder:text-white/20 focus:border-acid"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="PASSWORD"
            className="mb-4 w-full border-3 border-white/80 bg-black px-3 py-2.5 text-sm font-bold uppercase outline-none placeholder:text-white/20 focus:border-acid"
          />
          {error && (
            <p className="mb-3 border-3 border-danger bg-danger/10 px-2 py-1.5 text-xs font-bold uppercase text-danger">
              {error}
            </p>
          )}
          <button
            disabled={busy || !username || !password}
            className="flex w-full items-center justify-center gap-2 border-3 border-black bg-acid py-3 text-sm font-extrabold uppercase tracking-[0.2em] text-black shadow-hard-white transition active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-40"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} AUTHENTICATE
          </button>
        </motion.form>
      </div>
    </div>
  );
}

const TABS = [
  ["console", "CONSOLE", Settings2],
  ["results", "RESULTS", BarChart3],
  ["entries", "ENTRIES", ImageIcon],
  ["voters", "VOTERS", Users],
  ["logs", "LOGS", ScrollText],
] as const;

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>("console");
  const [ov, setOv] = useState<AdminOverview | null>(null);
  // True only while the highlight is sliding between tabs -> blur unselected then.
  const [sliding, setSliding] = useState(false);

  function go(next: Tab) {
    if (next === tab) return;
    setSliding(true);
    setTab(next);
    window.setTimeout(() => setSliding(false), 380);
  }

  const refresh = useCallback(async () => {
    try {
      setOv(await api.admin.overview());
    } catch {
      onLogout();
    }
  }, [onLogout]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 10_000);
    return () => clearInterval(t);
  }, [refresh]);

  return (
    <div className="min-h-[100dvh] pb-24 sm:pb-8">
      <Ticker text={`ADMIN · ${tab.toUpperCase()} · ${ov?.allow_vote_changes ? "VOTING OPEN" : "VOTING CLOSED"}`} />

      <div className="mx-auto max-w-5xl px-4 pt-5 sm:px-5 sm:py-8">
        {/* Slim bar on sub-pages; the full control console lives on Results. */}
        <header className="mb-4 flex items-center justify-between gap-3 border-3 border-white/80 bg-black p-3">
          <h1 className="flex items-center gap-2 text-lg font-extrabold uppercase tracking-tight sm:text-xl">
            <Shield className="h-5 w-5 text-acid" strokeWidth={2.5} /> CONSOLE
            <span className="hidden text-xs font-bold text-white/30 sm:inline">/ {tab}</span>
          </h1>
          <div className="flex items-center gap-2">
            <button onClick={refresh} className="border-3 border-white/40 p-2 text-white/70 hover:border-white hover:text-white active:bg-white/5" aria-label="Refresh">
              <RefreshCw className="h-4 w-4" />
            </button>
            <button onClick={onLogout} className="border-3 border-white/40 p-2 text-white/70 hover:border-danger hover:text-danger active:bg-white/5" aria-label="Log out">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="mb-4 hidden grid-cols-5 border-3 border-white/80 sm:grid">
          {TABS.map(([id, label, Icon], i) => {
            const active = tab === id;
            return (
              <button
                key={id}
                onClick={() => go(id)}
                className={`relative flex items-center justify-center gap-2 py-3 text-xs font-extrabold uppercase tracking-[0.15em] transition-[filter,color] duration-300 ${
                  active ? "text-black" : "bg-black text-white/50 hover:text-white"
                } ${sliding && !active ? "blur-[0.8px]" : "blur-0"} ${i < TABS.length - 1 ? "border-r-3 border-white/80" : ""}`}
              >
                {active && (
                  <motion.span
                    layoutId="tab-hl"
                    className="absolute inset-0 bg-acid"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="relative z-10 flex items-center gap-2"><Icon className="h-4 w-4" /> {label}</span>
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            {tab === "console" && <Console ov={ov} refresh={refresh} onLogout={onLogout} />}
            {tab === "results" && <Results />}
            {tab === "entries" && <Entries ov={ov} onChange={refresh} />}
            {tab === "voters" && <Voters onLogout={onLogout} />}
            {tab === "logs" && <AdminLogs />}
          </motion.div>
        </AnimatePresence>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t-3 border-white/80 bg-black pb-[env(safe-area-inset-bottom)] sm:hidden">
        {TABS.map(([id, label, Icon]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => go(id)}
              className={`relative flex flex-col items-center gap-1 py-3 text-[9px] font-extrabold uppercase tracking-[0.1em] transition-[filter,color] duration-300 ${
                active ? "text-black" : "text-white/40 active:text-white/70"
              } ${sliding && !active ? "blur-[0.7px]" : "blur-0"}`}
            >
              {active && (
                <motion.span
                  layoutId="tab-hl-mobile"
                  className="absolute inset-0 bg-acid"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <span className="relative z-10 flex flex-col items-center gap-1">
                <Icon className="h-5 w-5" />
                {label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number | string; tone: "acid" | "cyan" | "magenta" | "white" }) {
  const color = { acid: "text-acid", cyan: "text-cyan", magenta: "text-magenta", white: "text-white" }[tone];
  return (
    <div className="border-3 border-white/80 bg-black p-3">
      <div className="text-[9px] font-bold uppercase tracking-[0.25em] text-white/40">{label}</div>
      <div className={`mt-1 text-2xl font-extrabold tabular-nums ${color}`}>{value}</div>
    </div>
  );
}

/* ---------- console page: event controls + live counters ---------- */
function Console({ ov, refresh, onLogout }: { ov: AdminOverview | null; refresh: () => void; onLogout: () => void }) {
  const [busy, setBusy] = useState(false);
  const [flushing, setFlushing] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  // Pending destructive/side-effecting action awaiting confirmation.
  const [confirm, setConfirm] = useState<null | "close" | "open" | "push" | "reload">(null);

  function flash(kind: "ok" | "err", text: string) {
    setMsg({ kind, text });
    setTimeout(() => setMsg(null), 4000);
  }

  async function toggleVoting() {
    if (!ov) return;
    setBusy(true);
    try {
      await api.admin.setAllowChanges(!ov.allow_vote_changes);
      await refresh();
    } catch (e) {
      flash("err", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function pushNow() {
    setFlushing(true);
    try {
      const r = await api.admin.flush();
      flash("ok", r.pending > 0 ? `PUSHED ${r.flushed} · ${r.pending} PENDING` : `PUSHED ${r.flushed} ✓`);
      await refresh();
    } catch (e) {
      flash("err", (e as Error).message);
    } finally {
      setFlushing(false);
    }
  }

  async function reloadVoters() {
    setReloading(true);
    try {
      const r = await api.admin.reloadVoters();
      flash("ok", `RELOADED ${r.reloaded} VOTER HASHES ✓`);
      await refresh();
    } catch (e) {
      flash("err", (e as Error).message);
    } finally {
      setReloading(false);
    }
  }

  const open = ov?.allow_vote_changes;

  return (
    <div className="space-y-4">
      {ov && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          <Stat label="Students" value={ov.students} tone="acid" />
          <Stat label="Persisted" value={ov.votes} tone="cyan" />
          <Stat label="Candidates" value={ov.candidates.length} tone="magenta" />
          <Stat label="Shows" value={ov.performances.length} tone="white" />
        </div>
      )}

      <div className="border-3 border-white/80 bg-black p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="bg-acid px-2 py-0.5 text-[10px] font-extrabold text-black">CTRL</span>
        <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/40">event control</span>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button
          onClick={() => setConfirm(open ? "close" : "open")}
          disabled={busy || !ov}
          className={`flex items-center justify-center gap-2 border-3 py-3 text-[10px] font-extrabold uppercase tracking-[0.15em] transition disabled:opacity-40 ${
            open ? "border-danger text-danger hover:bg-danger/10" : "border-acid bg-acid text-black"
          }`}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : open ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
          {open ? "Close voting" : "Open voting"}
        </button>
        <button
          onClick={() => setConfirm("push")}
          disabled={flushing}
          className="flex items-center justify-center gap-2 border-3 border-cyan bg-cyan/10 py-3 text-[10px] font-extrabold uppercase tracking-[0.15em] text-cyan transition hover:bg-cyan/20 disabled:opacity-50"
        >
          {flushing ? <Loader2 className="h-4 w-4 animate-spin" /> : <DatabaseZap className="h-4 w-4" />}
          Push DB now
        </button>
        <button
          onClick={() => setConfirm("reload")}
          disabled={reloading}
          className="flex items-center justify-center gap-2 border-3 border-white/50 py-3 text-[10px] font-extrabold uppercase tracking-[0.15em] text-white/70 transition hover:border-acid hover:text-acid disabled:opacity-50"
        >
          {reloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          Reload voter hashes
        </button>
      </div>
      <AnimatePresence>
        {msg && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`mt-2 flex items-center justify-between gap-2 border-3 px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] ${
              msg.kind === "ok" ? "border-cyan bg-cyan/10 text-cyan" : "border-danger bg-danger/10 text-danger"
            }`}
          >
            {msg.text}
            <button onClick={() => setMsg(null)} aria-label="Dismiss"><X className="h-3.5 w-3.5" /></button>
          </motion.div>
        )}
      </AnimatePresence>
      <p className="mt-2 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.2em] text-white/25">
        <LogOut className="h-3 w-3" />
        <button onClick={onLogout} className="underline-offset-2 hover:text-danger hover:underline">log out</button>
      </p>
      </div>

      <AnimatePresence>
        {confirm && (
          <ConfirmDialog
            action={confirm}
            onCancel={() => setConfirm(null)}
            onConfirm={async () => {
              const a = confirm;
              setConfirm(null);
              if (a === "close" || a === "open") await toggleVoting();
              else if (a === "push") await pushNow();
              else await reloadVoters();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/* Confirmation dialog for console actions. Closing voting needs a typed check. */
function ConfirmDialog({
  action,
  onCancel,
  onConfirm,
}: {
  action: "close" | "open" | "push" | "reload";
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const [typed, setTyped] = useState("");
  const config = {
    close: {
      title: "Close voting?",
      body: "Every student will be blocked from voting immediately. This cannot be undone without re-opening.",
      cta: "Close voting",
      danger: true,
      phrase: "CLOSE",
    },
    open: {
      title: "Open voting?",
      body: "Students will be able to cast and change votes again.",
      cta: "Open voting",
      danger: false,
    },
    push: {
      title: "Push to database?",
      body: "Writes all buffered in-memory votes to Postgres right now.",
      cta: "Push now",
      danger: false,
    },
    reload: {
      title: "Reload voter hashes?",
      body: "Re-reads every student (id + NRC) and rebuilds the in-memory voter index. Safe to run mid-event.",
      cta: "Reload",
      danger: false,
    },
  }[action];

  const needsPhrase = !!config.phrase;
  const ok = !needsPhrase || typed.trim().toUpperCase() === config.phrase;

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onCancel}
    >
      <motion.div
        className={`w-full max-w-sm border-3 bg-black ${config.danger ? "border-danger" : "border-white/80"}`}
        initial={{ scale: 0.94, y: 16, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.96, opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-3 border-white/20 p-3">
          <span className={`text-xs font-extrabold uppercase tracking-[0.2em] ${config.danger ? "text-danger" : "text-white/60"}`}>
            Confirm
          </span>
          <button onClick={onCancel} aria-label="Close" className="border-2 border-white/40 p-1 text-white/60 hover:border-danger hover:text-danger">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4">
          <p className="mb-2 text-sm font-extrabold uppercase">{config.title}</p>
          <p className="mb-3 text-[11px] font-medium leading-relaxed text-white/50">{config.body}</p>
          {needsPhrase && (
            <label className="mb-3 block">
              <span className="mb-1 block text-[9px] font-bold uppercase tracking-[0.2em] text-white/40">
                Type <span className="text-danger">{config.phrase}</span> to confirm
              </span>
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoFocus
                autoComplete="off"
                className="w-full border-3 border-white/40 bg-black px-3 py-2 text-sm font-extrabold uppercase tracking-[0.2em] outline-none focus:border-danger"
              />
            </label>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={onCancel} className="border-3 border-white/40 py-2.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-white/70 hover:border-white active:bg-white/5">
              Cancel
            </button>
            <button
              onClick={onConfirm}
              disabled={!ok}
              className={`border-3 py-2.5 text-[10px] font-extrabold uppercase tracking-[0.15em] disabled:opacity-30 ${
                config.danger ? "border-danger bg-danger text-white" : "border-black bg-acid text-black"
              }`}
            >
              {config.cta}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ---------- entries (candidates + shows on one page) ---------- */
function Entries({ ov, onChange }: { ov: AdminOverview | null; onChange: () => void }) {
  const [section, setSection] = useState<"people" | "shows">("people");
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 border-3 border-white/80">
        {([
          ["people", "CANDIDATES"],
          ["shows", "PERFORMANCES"],
        ] as const).map(([id, label], i) => (
          <button
            key={id}
            onClick={() => setSection(id)}
            className={`py-2.5 text-[10px] font-extrabold uppercase tracking-[0.2em] transition ${
              section === id ? "bg-acid text-black" : "bg-black text-white/50 hover:text-white"
            } ${i === 0 ? "border-r-3 border-white/80" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>
      {section === "people" ? (
        <Candidates ov={ov} onChange={onChange} />
      ) : (
        <Performances ov={ov} onChange={onChange} />
      )}
    </div>
  );
}

function PhotoField({ value, onChange, compact }: { value: string; onChange: (url: string) => void; compact?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function pick(file: File) {
    setBusy(true);
    setErr(null);
    try {
      const r = await api.admin.upload(file);
      onChange(r.photo);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      {/* In card rows the photo already shows above, so skip the inline preview. */}
      {!compact && (
        <div className="h-12 w-12 shrink-0 overflow-hidden border-2 border-white/40 bg-edge">
          {value ? (
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-white/20">
              <ImageIcon className="h-5 w-5" />
            </div>
          )}
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="flex items-center gap-1 border-3 border-white/40 px-2 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.15em] text-white/70 hover:border-white active:bg-white/5 disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
        {value ? (compact ? "Photo" : "Change") : "Photo"}
      </button>
      {value && !compact && (
        <button type="button" onClick={() => onChange("")} className="border-3 border-danger/60 p-1.5 text-danger" aria-label="Remove photo">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
      {err && <span className="text-[9px] font-bold uppercase text-danger">{err}</span>}
    </div>
  );
}

/* ---------- results ---------- */
function Results() {
  const [rows, setRows] = useState<ResultRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [pieCat, setPieCat] = useState<Category>("KING");
  const [range, setRange] = useState(60);

  const load = useCallback(() => {
    api.admin.results().then(setRows).finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, [load]);

  const byCat = useMemo(
    () =>
      rows.reduce<Record<string, ResultRow[]>>((acc, r) => {
        (acc[r.category] ||= []).push(r);
        return acc;
      }, {}),
    [rows],
  );

  const catsPresent = ([...ROLE_ORDER, "PERFORMANCE"] as Category[]).filter((c) => byCat[c]?.length);
  const activePie = catsPresent.includes(pieCat) ? pieCat : catsPresent[0];

  return (
    <div className="space-y-4">
      {loading ? (
        <Spinner />
      ) : !rows.length ? (
        <Empty text="NO VOTES YET // APPEARS AFTER FLUSH" />
      ) : (
        <>
          {/* Visualisations */}
          <div className="grid gap-3 lg:grid-cols-2">
            <Panel className="p-4">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="bg-acid px-2 py-0.5 text-[10px] font-extrabold text-black">PIE</span>
                <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/40">vote share</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {catsPresent.map((c) => (
                  <button
                    key={c}
                    onClick={() => setPieCat(c)}
                    className={`border-2 px-2 py-1 text-[9px] font-extrabold uppercase tracking-[0.15em] ${
                      activePie === c ? "border-acid bg-acid text-black" : "border-white/30 text-white/50"
                    }`}
                  >
                    {categoryMeta[c].label}
                  </button>
                ))}
              </div>
              {activePie && <PieChart data={byCat[activePie]} />}
            </Panel>

            <Panel className="p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="bg-cyan px-2 py-0.5 text-[10px] font-extrabold text-black">SPEED</span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/40">votes / time</span>
                </div>
                <div className="flex gap-1">
                  {[15, 60, 240].map((m) => (
                    <button
                      key={m}
                      onClick={() => setRange(m)}
                      className={`border-2 px-2 py-1 text-[9px] font-extrabold uppercase ${
                        range === m ? "border-cyan bg-cyan text-black" : "border-white/30 text-white/50"
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                </div>
              </div>
              <ActivityChart minutes={range} />
            </Panel>
          </div>

          {/* Per-category results */}
          <div className="grid gap-3 md:grid-cols-2">
            {Object.entries(byCat).map(([cat, list]) => {
              const catTotal = list.reduce((n, r) => n + r.votes, 0);
              const label = categoryMeta[cat as Category]?.label ?? cat;
              return (
                <Panel key={cat} className="p-4">
                  <div className="mb-3 flex items-center gap-3">
                    <span className="bg-acid px-2 py-0.5 text-xs font-extrabold text-black">{label.slice(0, 2).toUpperCase()}</span>
                    <h2 className="text-sm font-extrabold uppercase tracking-[0.25em] text-white">{label}</h2>
                    <span className="ml-auto tabular-nums text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">
                      {catTotal} vote{catTotal === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="space-y-3">
                    {list.map((r) => {
                      const pct = catTotal ? Math.round((r.votes / catTotal) * 100) : 0;
                      return (
                        <div key={r.target_id} className="flex items-center gap-3">
                          <div className="h-10 w-8 shrink-0 overflow-hidden border-2 border-white/20 bg-edge">
                            {r.photo ? <img src={r.photo} alt="" className="h-full w-full object-cover" /> : null}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="mb-1 flex items-baseline justify-between gap-2 text-xs font-bold uppercase">
                              <span className="truncate text-white/70">{r.name}</span>
                              <span className="shrink-0 tabular-nums">
                                <span className="text-acid">{r.votes}</span>
                                <span className="ml-1.5 text-white/40">{pct}%</span>
                              </span>
                            </div>
                            <div className="h-2 border-2 border-white/40">
                              <motion.div
                                className="h-full bg-acid"
                                initial={{ width: 0 }}
                                animate={{ width: `${pct}%` }}
                                transition={{ type: "spring", stiffness: 120, damping: 20 }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Panel>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* SVG pie chart with legend. */
const PIE_COLORS = ["#c6ff00", "#00e5ff", "#ff00d4", "#fbbf24", "#f472b6", "#a3e635", "#60a5fa", "#fb923c"];

function PieChart({ data }: { data: ResultRow[] }) {
  const total = data.reduce((n, r) => n + r.votes, 0);
  let acc = 0;
  const arcs = data.map((r, i) => {
    const frac = total ? r.votes / total : 0;
    const start = acc;
    acc += frac;
    return { ...r, start, frac, color: PIE_COLORS[i % PIE_COLORS.length] };
  });

  const R = 80;
  const C = 90;
  const pt = (a: number) => [C + R * Math.sin(a), C - R * Math.cos(a)];
  const arcsSvg = arcs.map((a) => {
    if (a.frac <= 0) return null;
    if (a.frac >= 0.9999) return <circle key={a.target_id} cx={C} cy={C} r={R} fill={a.color} fillOpacity={0.85} />;
    const a0 = a.start * 2 * Math.PI;
    const a1 = (a.start + a.frac) * 2 * Math.PI;
    const [x0, y0] = pt(a0);
    const [x1, y1] = pt(a1);
    const large = a.frac > 0.5 ? 1 : 0;
    return (
      <path
        key={a.target_id}
        d={`M ${C} ${C} L ${x0} ${y0} A ${R} ${R} 0 ${large} 1 ${x1} ${y1} Z`}
        fill={a.color}
        fillOpacity={0.85}
        stroke="#000"
        strokeWidth={2}
      />
    );
  });

  return (
    <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row">
      <svg viewBox="0 0 180 180" className="h-40 w-40 shrink-0">
        {arcsSvg}
        <circle cx={C} cy={C} r={R} fill="none" stroke="#fff" strokeWidth={2} />
        <text x={C} y={C - 3} textAnchor="middle" className="fill-white text-[18px] font-extrabold">{total}</text>
        <text x={C} y={C + 12} textAnchor="middle" className="fill-white/40 text-[8px] font-bold uppercase">votes</text>
      </svg>
      <ul className="min-w-0 flex-1 space-y-1">
        {arcs.map((a) => (
          <li key={a.target_id} className="flex items-center gap-2 text-[10px] font-bold uppercase">
            <span className="h-3 w-3 shrink-0 border border-black" style={{ background: a.color }} />
            <span className="truncate text-white/70">{a.name}</span>
            <span className="ml-auto shrink-0 tabular-nums text-white/40">{Math.round(a.frac * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* Voting-speed line/area chart over the selected window. */
function ActivityChart({ minutes }: { minutes: number }) {
  const [points, setPoints] = useState<{ t: string; votes: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const bucket = minutes <= 15 ? 30 : minutes <= 60 ? 60 : 300;
    const load = () =>
      api.admin
        .activity(minutes, bucket)
        .then((r) => alive && setPoints(r.points))
        .catch(() => {})
        .finally(() => alive && setLoading(false));
    load();
    const t = setInterval(load, 15_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [minutes]);

  if (loading) return <Spinner />;
  if (!points.length) return <Empty text={`NO VOTES IN LAST ${minutes} MIN`} />;

  const W = 320;
  const H = 120;
  const pad = 6;
  const max = Math.max(1, ...points.map((p) => p.votes));
  const stepX = points.length > 1 ? (W - pad * 2) / (points.length - 1) : 0;
  const xy = points.map((p, i) => [
    pad + i * stepX,
    H - pad - (p.votes / max) * (H - pad * 2),
  ]);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"} ${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${line} L ${xy[xy.length - 1][0].toFixed(1)} ${H - pad} L ${xy[0][0].toFixed(1)} ${H - pad} Z`;
  const total = points.reduce((n, p) => n + p.votes, 0);
  const peak = Math.max(...points.map((p) => p.votes));

  return (
    <div className="mt-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-32 w-full" preserveAspectRatio="none">
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} stroke="#ffffff18" strokeWidth={1} />
        ))}
        <path d={area} fill="#00e5ff22" />
        <path d={line} fill="none" stroke="#00e5ff" strokeWidth={2} strokeLinejoin="round" />
        {xy.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={1.6} fill="#00e5ff" />
        ))}
      </svg>
      <div className="mt-1 flex justify-between text-[9px] font-bold uppercase tracking-[0.15em] text-white/30">
        <span>{total} VOTES</span>
        <span>PEAK {peak}/BUCKET</span>
      </div>
    </div>
  );
}

/* ---------- candidates ---------- */
function Candidates({ ov, onChange }: { ov: AdminOverview | null; onChange: () => void }) {
  const [cat, setCat] = useState<Category>("KING");
  const [name, setName] = useState("");
  const [photo, setPhoto] = useState("");

  async function add() {
    if (!name.trim()) return;
    await api.admin.createCandidate({ category: cat, name: name.trim(), photo });
    setName("");
    setPhoto("");
    await onChange();
  }

  async function toggle(c: Candidate) {
    await api.admin.updateCandidate(c.id, { active: !c.active });
    await onChange();
  }

  async function remove(c: Candidate) {
    if (!confirm(`DELETE ${c.name} + its votes?`)) return;
    await api.admin.deleteCandidate(c.id, c.category);
    await onChange();
  }

  const list = ov?.candidates.filter((c) => c.category === cat) ?? [];

  return (
    <div className="space-y-3">
      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {ROLE_ORDER.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`shrink-0 border-3 px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] transition ${
              cat === c ? "border-black bg-acid text-black" : "border-white/40 text-white/60"
            }`}
          >
            {categoryMeta[c].label}
          </button>
        ))}
      </div>

      <div className="grid gap-2 border-3 border-white/80 bg-black p-3 sm:grid-cols-[1fr_auto_auto]">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={`NEW ${categoryMeta[cat].label.toUpperCase()} NAME`}
          className="border-3 border-white/40 bg-black px-3 py-2 text-sm font-bold uppercase outline-none placeholder:text-white/20 focus:border-acid"
        />
        <PhotoField value={photo} onChange={setPhoto} />
        <button onClick={add} className="flex items-center justify-center gap-1.5 border-3 border-black bg-acid px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] text-black shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none">
          <Plus className="h-4 w-4" /> ADD
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
        {list.map((c) => (
          <div key={c.id} className={`border-3 bg-black ${c.active ? "border-white/40" : "border-white/10 opacity-60"}`}>
            <div className="relative aspect-[3/4] bg-edge">
              {c.photo ? <img src={c.photo} alt={c.name} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-white/15"><ImageIcon className="h-8 w-8" /></div>}
            </div>
            <div className="p-2">
              <p className="truncate text-xs font-extrabold uppercase">{c.name}</p>
              <div className="mt-1.5 flex items-center gap-1.5">
                <button
                  onClick={() => toggle(c)}
                  className={`flex items-center gap-1 border-2 px-1.5 py-1 text-[8px] font-extrabold uppercase ${c.active ? "border-cyan text-cyan" : "border-white/30 text-white/50"}`}
                >
                  {c.active ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                  {c.active ? "LIVE" : "OFF"}
                </button>
                <button onClick={() => remove(c)} className="ml-auto border-2 border-danger/60 p-1 text-danger active:bg-danger/10">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
        {!list.length && <div className="col-span-full"><Empty text="NO CANDIDATES IN THIS CATEGORY" /></div>}
      </div>
    </div>
  );
}

/* ---------- performances ---------- */
function Performances({ ov, onChange }: { ov: AdminOverview | null; onChange: () => void }) {
  const [name, setName] = useState("");
  const [photo, setPhoto] = useState("");

  async function add() {
    if (!name.trim()) return;
    await api.admin.createPerf(name.trim(), photo);
    setName("");
    setPhoto("");
    await onChange();
  }

  async function setPhotoFor(p: Performance, url: string) {
    await api.admin.updatePerf(p.id, { photo: url });
    await onChange();
  }

  async function toggle(p: Performance) {
    await api.admin.updatePerf(p.id, { active: !p.active });
    await onChange();
  }

  async function remove(p: Performance) {
    if (!confirm(`DELETE ${p.name} + all its votes?`)) return;
    await api.admin.deletePerf(p.id);
    await onChange();
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-2 border-3 border-white/80 bg-black p-3 sm:grid-cols-[1fr_auto_auto]">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="NEW PERFORMANCE NAME"
          className="border-3 border-white/40 bg-black px-3 py-2 text-sm font-bold uppercase outline-none placeholder:text-white/20 focus:border-acid"
        />
        <PhotoField value={photo} onChange={setPhoto} />
        <button onClick={add} className="flex items-center justify-center gap-1.5 border-3 border-black bg-acid px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] text-black shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none">
          <Plus className="h-4 w-4" /> ADD
        </button>
      </div>

      {/* Responsive card grid — same shape as the candidates tab */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {ov?.performances.map((p) => (
          <PerformanceCard
            key={p.id}
            perf={p}
            onToggle={() => toggle(p)}
            onDelete={() => remove(p)}
            onPhoto={(url) => setPhotoFor(p, url)}
          />
        ))}
        {!ov?.performances.length && (
          <div className="col-span-full">
            <Empty text="NO PERFORMANCES" />
          </div>
        )}
      </div>
    </div>
  );
}

function PerformanceCard({
  perf,
  onToggle,
  onDelete,
  onPhoto,
}: {
  perf: Performance;
  onToggle: () => void;
  onDelete: () => void;
  onPhoto: (url: string) => Promise<void>;
}) {
  return (
    <div className={`flex flex-col border-3 bg-black ${perf.active ? "border-white/40" : "border-white/10 opacity-60"}`}>
      {/* Photo */}
      <div className="relative aspect-[4/3] w-full bg-edge">
        {perf.photo ? (
          <img src={perf.photo} alt={perf.name} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-white/15">
            <ImageIcon className="h-8 w-8" />
          </div>
        )}
        <span
          className={`absolute left-2 top-2 border-2 px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.15em] ${
            perf.active ? "border-black bg-acid text-black" : "border-white/40 bg-black text-white/50"
          }`}
        >
          {perf.active ? "● LIVE" : "○ HIDDEN"}
        </span>
      </div>

      <div className="p-2">
        <p className={`truncate text-sm font-extrabold uppercase ${perf.active ? "text-white" : "text-white/40 line-through"}`}>
          {perf.name}
        </p>
        <div className="mt-2 flex items-center gap-1.5">
          <PhotoField value={perf.photo} onChange={(url) => void onPhoto(url)} compact />
          <button
            onClick={onToggle}
            className={`border-3 px-2 py-1 text-[9px] font-extrabold uppercase tracking-[0.1em] ${perf.active ? "border-cyan text-cyan" : "border-white/30 text-white/50"}`}
          >
            {perf.active ? "HIDE" : "SHOW"}
          </button>
          <button onClick={onDelete} className="ml-auto border-3 border-danger/60 p-1.5 text-danger active:bg-danger/10" aria-label="Delete">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- voters ---------- */
const PAGE_SIZE = 20;

function Voters({ onLogout }: { onLogout: () => void }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<Voter[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Voter | null>(null);
  const [form, setForm] = useState({ student_id: "", name: "", nrc: "" });
  const [err, setErr] = useState<string | null>(null);

  const search = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.admin.searchVoters(q, PAGE_SIZE, page * PAGE_SIZE);
      setRows(res.items);
      setTotal(res.total);
    } catch {
      onLogout();
    } finally {
      setLoading(false);
    }
  }, [q, page, onLogout]);

  useEffect(() => {
    const t = setTimeout(search, 250);
    return () => clearTimeout(t);
  }, [search]);

  // Back to page 1 whenever the query changes.
  useEffect(() => {
    setPage(0);
  }, [q]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      await api.admin.createVoter(form);
      setForm({ student_id: "", name: "", nrc: "" });
      await search();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function remove(id: string) {
    if (!confirm(`REMOVE VOTER ${id} + VOTES?`)) return;
    await api.admin.deleteVoter(id);
    if (selected?.student_id === id) setSelected(null);
    await search();
  }

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-3">
      <form onSubmit={add} className="grid gap-2 border-3 border-white/80 bg-black p-3 sm:grid-cols-[1fr_1.2fr_1.4fr_auto]">
        <input value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })} placeholder="STUDENT ID" className="border-3 border-white/40 bg-black px-3 py-2 text-sm font-bold uppercase outline-none placeholder:text-white/20 focus:border-acid" />
        <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="NAME" className="border-3 border-white/40 bg-black px-3 py-2 text-sm font-bold uppercase outline-none placeholder:text-white/20 focus:border-acid" />
        <input value={form.nrc} onChange={(e) => setForm({ ...form, nrc: e.target.value })} placeholder="NRC" className="border-3 border-white/40 bg-black px-3 py-2 font-mono text-sm outline-none placeholder:text-white/20 focus:border-acid" />
        <button className="flex items-center justify-center gap-1.5 border-3 border-black bg-acid px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] text-black">
          <UserPlus className="h-4 w-4" /> ADD
        </button>
        {err && <p className="col-span-full border-3 border-danger bg-danger/10 px-2 py-1 text-xs font-bold uppercase text-danger">{err}</p>}
      </form>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="SEARCH ID / NAME / NRC"
          className="w-full border-3 border-white/80 bg-black py-2.5 pl-9 pr-3 text-sm font-bold uppercase outline-none placeholder:text-white/20 focus:border-acid"
        />
      </div>

      <div className="border-3 border-white/80 bg-black">
        {rows.map((v, i) => (
          <div key={v.student_id} className={`flex items-center justify-between gap-2 px-3 py-3 ${i ? "border-t-2 border-white/10" : ""}`}>
            <button
              onClick={() => setSelected(v)}
              className="min-w-0 flex-1 text-left transition hover:opacity-70 active:opacity-50"
            >
              <p className="truncate text-sm font-bold uppercase">
                {v.name} <span className="text-acid">#{v.student_id}</span>
              </p>
              <p className="truncate font-mono text-[11px] text-white/30">{v.nrc}</p>
              <p className="truncate font-mono text-[9px] text-cyan/50" title={v.voter_hash}>
                {v.voter_hash}
              </p>
            </button>
            <ChevronRight className="h-4 w-4 shrink-0 text-white/30" />
            <button onClick={() => remove(v.student_id)} className="shrink-0 border-3 border-danger/60 p-1.5 text-danger active:bg-danger/10">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        {!rows.length && !loading && <Empty text="NO MATCHES" />}
        {loading && <Spinner />}
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">
          {total} VOTER{total === 1 ? "" : "S"}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            className="flex items-center gap-1 border-3 border-white/40 px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-white/70 hover:border-white disabled:opacity-30"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev
          </button>
          <span className="min-w-[70px] text-center text-[10px] font-extrabold uppercase tracking-[0.15em] text-white/60">
            {page + 1} / {pages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}
            disabled={page >= pages - 1}
            className="flex items-center gap-1 border-3 border-white/40 px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-white/70 hover:border-white disabled:opacity-30"
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {selected && (
          <VoterVotesModal voter={selected} onClose={() => setSelected(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}

/* Ballot for one student: every category with their pick. */
function VoterVotesModal({ voter, onClose }: { voter: Voter; onClose: () => void }) {
  const [votes, setVotes] = useState<VoterVote[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.admin
      .voterVotes(voter.student_id)
      .then((r) => setVotes(r.choices))
      .catch((e) => setErr((e as Error).message));
  }, [voter.student_id]);

  const byCat = new Map((votes ?? []).map((v) => [v.category, v]));
  const cats: Category[] = [...ROLE_ORDER, "PERFORMANCE"];

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="w-full max-w-md border-3 border-white/80 bg-black"
        initial={{ scale: 0.94, y: 16, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.96, opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 border-b-3 border-white/80 p-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold uppercase">{voter.name}</p>
            <p className="truncate font-mono text-[10px] text-white/40">
              #{voter.student_id} · {voter.nrc}
            </p>
            <button
              onClick={() => navigator.clipboard?.writeText(voter.voter_hash)}
              title={voter.voter_hash}
              className="mt-1 block w-full truncate text-left font-mono text-[9px] text-cyan/60 hover:text-cyan"
            >
              hash: {voter.voter_hash}
            </button>
          </div>
          <button onClick={onClose} aria-label="Close" className="shrink-0 border-2 border-white/40 p-1 text-white/60 hover:border-danger hover:text-danger">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] space-y-1.5 overflow-y-auto p-3">
          {!votes && !err && <Spinner />}
          {err && <p className="text-xs font-bold uppercase text-danger">{err}</p>}
          {votes &&
            cats.map((cat) => {
              const v = byCat.get(cat);
              return (
                <div key={cat} className="flex items-center gap-2 border-2 border-white/15 p-2">
                  <div className="h-12 w-9 shrink-0 overflow-hidden border-2 border-white/20 bg-edge">
                    {v?.photo ? (
                      <img src={v.photo} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-white/15">
                        <Crown category={cat} className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/40">{categoryMeta[cat].label}</p>
                    <p className={`truncate text-xs font-extrabold uppercase ${v ? "text-white" : "text-white/25"}`}>
                      {v ? v.name : "— not voted —"}
                    </p>
                  </div>
                  {v ? <Check className="h-4 w-4 shrink-0 text-acid" strokeWidth={3} /> : <X className="h-4 w-4 shrink-0 text-white/15" />}
                </div>
              );
            })}
        </div>

        <div className="border-t-3 border-white/80 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.2em] text-white/40">
          {votes ? `${votes.length} / ${cats.length} categories voted` : "loading…"}
        </div>
      </motion.div>
    </motion.div>
  );
}

function Spinner() {
  return (
    <div className="flex justify-center py-12">
      <Loader2 className="h-8 w-8 animate-spin text-acid" />
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="py-8 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-white/30">{text}</p>;
}
