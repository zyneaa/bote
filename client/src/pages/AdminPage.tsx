import { useCallback, useEffect, useRef, useState } from "react";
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

type Tab = "results" | "candidates" | "performances" | "voters";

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
  ["results", "RESULTS", BarChart3],
  ["candidates", "CANDS", ImageIcon],
  ["performances", "SHOWS", Plus],
  ["voters", "VOTERS", Users],
] as const;

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>("results");
  const [ov, setOv] = useState<AdminOverview | null>(null);
  const [busy, setBusy] = useState(false);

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

  async function toggleVoting() {
    if (!ov) return;
    setBusy(true);
    try {
      await api.admin.setAllowChanges(!ov.allow_vote_changes);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const [flushing, setFlushing] = useState(false);
  const [flushMsg, setFlushMsg] = useState<string | null>(null);
  async function pushNow() {
    setFlushing(true);
    setFlushMsg(null);
    try {
      const r = await api.admin.flush();
      setFlushMsg(r.pending > 0 ? `PUSHED ${r.flushed} · ${r.pending} PENDING` : `PUSHED ${r.flushed} ✓`);
      await refresh();
    } catch (e) {
      setFlushMsg((e as Error).message.toUpperCase());
    } finally {
      setFlushing(false);
      setTimeout(() => setFlushMsg(null), 4000);
    }
  }

  return (
    <div className="min-h-[100dvh] pb-24 sm:pb-8">
      <Ticker text="ADMIN CONSOLE · LIVE CONTROL" />

      <div className="mx-auto max-w-5xl px-4 pt-5 sm:px-5 sm:py-8">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3 border-3 border-white/80 bg-black p-3">
          <h1 className="flex items-center gap-2 text-lg font-extrabold uppercase tracking-tight sm:text-xl">
            <Shield className="h-5 w-5 text-acid" strokeWidth={2.5} /> CONSOLE
          </h1>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleVoting}
              disabled={busy || !ov}
              className={`flex items-center gap-1.5 border-3 px-2.5 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] transition ${
                ov?.allow_vote_changes ? "border-acid bg-acid text-black" : "border-danger bg-danger/10 text-danger"
              }`}
            >
              {ov?.allow_vote_changes ? <LockOpen className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              {ov?.allow_vote_changes ? "VOTING OPEN" : "CLOSED"}
            </button>
            <button
              onClick={pushNow}
              disabled={flushing}
              title="Write in-memory votes to the database now"
              className="flex items-center gap-1.5 border-3 border-cyan bg-cyan/10 px-2.5 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-cyan transition hover:bg-cyan/20 disabled:opacity-50"
            >
              {flushing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <DatabaseZap className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">Push DB</span>
            </button>
            <button onClick={refresh} className="border-3 border-white/40 p-2 text-white/70 hover:border-white hover:text-white active:bg-white/5">
              <RefreshCw className="h-4 w-4" />
            </button>
            <button onClick={onLogout} className="border-3 border-white/40 p-2 text-white/70 hover:border-danger hover:text-danger active:bg-white/5">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <AnimatePresence>
          {flushMsg && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mb-4 flex items-center justify-between gap-2 border-3 border-cyan bg-cyan/10 px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-cyan"
            >
              {flushMsg}
              <button onClick={() => setFlushMsg(null)} aria-label="Dismiss"><X className="h-3.5 w-3.5" /></button>
            </motion.div>
          )}
        </AnimatePresence>

        {ov && (
          <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            <Stat label="Students" value={ov.students} tone="acid" />
            <Stat label="Persisted" value={ov.votes} tone="cyan" />
            <Stat label="Candidates" value={ov.candidates.length} tone="magenta" />
            <Stat label="Shows" value={ov.performances.length} tone="white" />
          </div>
        )}

        <div className="mb-4 hidden grid-cols-4 border-3 border-white/80 sm:grid">
          {TABS.map(([id, label, Icon], i) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center justify-center gap-2 py-3 text-xs font-extrabold uppercase tracking-[0.15em] transition ${
                tab === id ? "bg-acid text-black" : "bg-black text-white/50 hover:text-white"
              } ${i < TABS.length - 1 ? "border-r-3 border-white/80" : ""}`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            {tab === "results" && <Results />}
            {tab === "candidates" && <Candidates ov={ov} onChange={refresh} />}
            {tab === "performances" && <Performances ov={ov} onChange={refresh} />}
            {tab === "voters" && <Voters onLogout={onLogout} />}
          </motion.div>
        </AnimatePresence>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t-3 border-white/80 bg-black pb-[env(safe-area-inset-bottom)] sm:hidden">
        {TABS.map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex flex-col items-center gap-1 py-3 text-[9px] font-extrabold uppercase tracking-[0.1em] transition ${
              tab === id ? "bg-acid text-black" : "text-white/40 active:text-white/70"
            }`}
          >
            <Icon className="h-5 w-5" />
            {label}
          </button>
        ))}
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

/* ---------- image upload field ---------- */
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

  const load = useCallback(() => {
    api.admin.results().then(setRows).finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, [load]);

  if (loading) return <Spinner />;

  const byCat = rows.reduce<Record<string, ResultRow[]>>((acc, r) => {
    (acc[r.category] ||= []).push(r);
    return acc;
  }, {});

  if (!rows.length) return <Empty text="NO VOTES YET // APPEARS AFTER FLUSH" />;

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {Object.entries(byCat).map(([cat, list]) => {
        // Bars are shares of ALL votes cast in this category (not relative to the leader).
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
