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
  Pencil,
  Type,
  AlignLeft,
  Hash,
  Gamepad2,
  Trophy,
  Swords,
  Medal,
  ListOrdered,
  CalendarDays,
  Flag,
  User,
  IdCard,
  FileText,
  Layers,
  Play,
  Star,
  QrCode,
  Download,
  UserMinus,
  Ticket,
  Award,
  Dices,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  api,
  categoryMeta,
  ROLE_ORDER,
  ESPORTS_GAMES,
  session,
  type AdminOverview,
  type Candidate,
  type Category,
  type Performance,
  type Project,
  type EsportsTeam,
  type EsportsPlayer,
  type Standing,
  type EsportsBracket,
  type ResultRow,
  type Voter,
  type VoterVote,
  type Credit,
  type AdminUser,
} from "../lib/api";
import { Panel, Ticker } from "../components/ui";
import { Crown } from "../components/Crown";
import AdminLogs from "./AdminLogs";
import QRTicket, { type TicketData } from "../components/QRTicket";
import { downloadTicketsPDF } from "../lib/ticketPdf";

type Tab = "console" | "results" | "entries" | "voters" | "spin" | "logs";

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

  // Drop any stale/expired token so we always start from a clean sign-in.
  useEffect(() => {
    session.clearAdmin();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.admin.login(username.trim().toLowerCase(), password);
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
          className="w-full max-w-sm border-3 border-fg bg-base p-6"
        >
          <div className="mb-6 flex items-center gap-3 border-b-3 border-fg/50 pb-4">
            <div className="flex h-11 w-11 items-center justify-center border-3 border-acid bg-acid">
              <Shield className="h-5 w-5 text-fg" strokeWidth={2.5} />
            </div>
            <div>
              <h1 className="text-lg font-extrabold uppercase tracking-tight">Admin</h1>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-fg/40">sign in required</p>
            </div>
          </div>
          <Field label="Username" icon={User} className="mb-3">
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="USERNAME"
              autoFocus
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoComplete="username"
              className={`${FIELD} px-3 py-2.5 text-sm font-bold uppercase`}
            />
          </Field>
          <Field label="Password" icon={KeyRound} className="mb-4">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="PASSWORD"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoComplete="current-password"
              className={`${FIELD} px-3 py-2.5 text-sm font-bold uppercase`}
            />
          </Field>
          {error && (
            <p className="mb-3 border-3 border-danger bg-danger/10 px-2 py-1.5 text-xs font-bold uppercase text-danger">
              {error}
            </p>
          )}
          <button
            disabled={busy || !username || !password}
            className="flex w-full items-center justify-center gap-2 border-3 border-fg bg-acid py-3 text-sm font-extrabold uppercase tracking-[0.2em] text-fg shadow-hard-white transition active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-40"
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
  ["spin", "SPIN", Dices],
  ["logs", "LOGS", ScrollText],
] as const;

/** Fixed MLBB in-game roles. */
const MLBB_ROLES = ["Roamer", "Jungler", "Midlaner", "Offlaner", "Gold Laner"] as const;

/**
 * Shared field styling for admin inputs, textareas and selects. Idle fields have
 * a black border on the base background (like the manual login); the focused
 * field softens to a grey border and pops a hard black shadow.
 */
const FIELD = [
  "w-full border-3 border-fg bg-base outline-none transition-[box-shadow,border-color] duration-150 ease-out",
  "placeholder:text-fg/20",
  "focus:border-fg/40 focus:shadow-hard-acid",
  "disabled:opacity-40",
].join(" ");

/** Split a comma/newline separated blob into trimmed, non-empty parts. */
function splitList(blob: string): string[] {
  return blob
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Labelled form control. Renders a title with an icon above the wrapped
 * input/textarea/select so every admin field carries its own name.
 */
function Field({
  label,
  icon: Icon,
  hint,
  className = "",
  children,
}: {
  label: string;
  icon?: LucideIcon;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.2em] text-fg/40">
        {Icon && <Icon className="h-3 w-3" strokeWidth={2.5} />}
        {label}
        {hint && <span className="text-fg/25">· {hint}</span>}
      </span>
      {children}
    </label>
  );
}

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
    } catch (e) {
      // Only sign out when the token is actually rejected; keep the session on
      // transient/network errors so a blip doesn't kick the operator out.
      if ((e as { status?: number }).status === 401) onLogout();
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
        <header className="mb-4 flex items-center justify-between gap-3 border-3 border-fg bg-base p-3">
          <h1 className="flex items-center gap-2 text-lg font-extrabold uppercase tracking-tight sm:text-xl">
            <Shield className="h-5 w-5 text-accent" strokeWidth={2.5} /> CONSOLE
            <span className="hidden text-xs font-bold text-fg/30 sm:inline">/ {tab}</span>
          </h1>
          <div className="flex items-center gap-2">
            <button onClick={refresh} className="border-3 border-fg/80 p-2 text-fg/70 hover:border-fg hover:text-fg active:bg-fg/5" aria-label="Refresh">
              <RefreshCw className="h-4 w-4" />
            </button>
            <button onClick={onLogout} className="border-3 border-fg/80 p-2 text-fg/70 hover:border-danger hover:text-danger active:bg-fg/5" aria-label="Log out">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="mb-4 hidden grid-cols-6 border-3 border-fg sm:grid">
          {TABS.map(([id, label, Icon], i) => {
            const active = tab === id;
            return (
              <button
                key={id}
                onClick={() => go(id)}
                className={`relative flex items-center justify-center gap-2 py-3 text-xs font-extrabold uppercase tracking-[0.15em] transition-[filter,color] duration-300 ${
                  active ? "text-fg" : "bg-base text-fg/50 hover:text-fg"
                } ${sliding && !active ? "blur-[0.8px]" : "blur-0"} ${i < TABS.length - 1 ? "border-r-3 border-fg" : ""}`}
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
            {tab === "spin" && <SpinRedirect />}
            {tab === "logs" && <AdminLogs />}
          </motion.div>
        </AnimatePresence>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t-3 border-fg bg-base pb-[env(safe-area-inset-bottom)] sm:hidden">
        {TABS.map(([id, label, Icon]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => go(id)}
              className={`relative flex flex-col items-center gap-1 py-3 text-[9px] font-extrabold uppercase tracking-[0.1em] transition-[filter,color] duration-300 ${
                active ? "text-fg" : "text-fg/40 active:text-fg/70"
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
  const color = { acid: "text-accent", cyan: "text-accent", magenta: "text-magenta", white: "text-fg" }[tone];
  return (
    <div className="border-3 border-fg bg-base p-3">
      <div className="text-[9px] font-bold uppercase tracking-[0.25em] text-fg/40">{label}</div>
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

      <div className="border-3 border-fg bg-base p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="bg-acid px-2 py-0.5 text-[10px] font-extrabold text-fg">CTRL</span>
        <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-fg/40">event control</span>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button
          onClick={() => setConfirm(open ? "close" : "open")}
          disabled={busy || !ov}
          className={`flex items-center justify-center gap-2 border-3 py-3 text-[10px] font-extrabold uppercase tracking-[0.15em] transition disabled:opacity-40 ${
            open ? "border-danger text-danger hover:bg-danger/10" : "border-fg bg-acid text-fg"
          }`}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : open ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
          {open ? "Close voting" : "Open voting"}
        </button>
        <button
          onClick={() => setConfirm("push")}
          disabled={flushing}
          className="flex items-center justify-center gap-2 border-3 border-fg bg-cyan/10 py-3 text-[10px] font-extrabold uppercase tracking-[0.15em] text-accent transition hover:bg-cyan/20 disabled:opacity-50"
        >
          {flushing ? <Loader2 className="h-4 w-4 animate-spin" /> : <DatabaseZap className="h-4 w-4" />}
          Push DB now
        </button>
        <button
          onClick={() => setConfirm("reload")}
          disabled={reloading}
          className="flex items-center justify-center gap-2 border-3 border-fg/80 py-3 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg/70 transition hover:border-acid hover:text-accent disabled:opacity-50"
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
              msg.kind === "ok" ? "border-cyan bg-cyan/10 text-accent" : "border-danger bg-danger/10 text-danger"
            }`}
          >
            {msg.text}
            <button onClick={() => setMsg(null)} aria-label="Dismiss"><X className="h-3.5 w-3.5" /></button>
          </motion.div>
        )}
      </AnimatePresence>
      <p className="mt-2 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.2em] text-fg/25">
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

      <AdminsPanel />
    </div>
  );
}

/* ---------- admin accounts ---------- */
function AdminsPanel() {
  const [rows, setRows] = useState<AdminUser[] | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const load = useCallback(() => {
    api.admin
      .listAdmins()
      .then((r) => setRows(r.items))
      .catch(() => setRows([]));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function create() {
    if (!username.trim() || password.length < 8) {
      setMsg({ kind: "err", text: "Username required and password ≥ 8 chars" });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await api.admin.createAdmin(username.trim(), password);
      setMsg({ kind: "ok", text: `SAVED ${username.trim().toUpperCase()}` });
      setUsername("");
      setPassword("");
      load();
    } catch (e) {
      setMsg({ kind: "err", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(u: AdminUser) {
    const pw = prompt(`New password for ${u.username} (min 8 chars):`);
    if (!pw) return;
    if (pw.length < 8) {
      setMsg({ kind: "err", text: "Password must be at least 8 characters" });
      return;
    }
    try {
      await api.admin.updateAdmin(u.username, pw);
      setMsg({ kind: "ok", text: `PASSWORD UPDATED FOR ${u.username.toUpperCase()}` });
    } catch (e) {
      setMsg({ kind: "err", text: (e as Error).message });
    }
  }

  async function remove(u: AdminUser) {
    if (!confirm(`DELETE admin ${u.username}?`)) return;
    try {
      await api.admin.deleteAdmin(u.username);
      load();
    } catch (e) {
      setMsg({ kind: "err", text: (e as Error).message });
    }
  }

  return (
    <div className="border-3 border-fg bg-base p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="bg-magenta px-2 py-0.5 text-[10px] font-extrabold text-white">ADMINS</span>
        <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-fg/40">admin accounts</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
        <Field label="Username" icon={User}>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="NEW ADMIN USERNAME"
            autoComplete="off"
            className={`${FIELD} px-3 py-2 text-sm font-bold uppercase`}
          />
        </Field>
        <Field label="Password" icon={KeyRound} hint="min 8 chars">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="PASSWORD"
            autoComplete="new-password"
            className={`${FIELD} px-3 py-2 text-sm font-bold`}
          />
        </Field>
        <div className="flex items-end">
          <button
            onClick={create}
            disabled={busy}
            className="flex w-full items-center justify-center gap-1.5 border-3 border-fg bg-acid px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] text-fg shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-40"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} Add admin
          </button>
        </div>
      </div>

      {msg && (
        <p className={`mt-2 border-3 px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] ${msg.kind === "ok" ? "border-cyan bg-cyan/10 text-accent" : "border-danger bg-danger/10 text-danger"}`}>
          {msg.text}
        </p>
      )}

      <div className="mt-3 border-3 border-fg">
        {(rows ?? []).map((u, i) => (
          <div key={u.username} className={`flex items-center justify-between gap-2 px-3 py-2 ${i ? "border-t-2 border-fg/30" : ""}`}>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold uppercase">{u.username}</p>
              <p className="truncate text-[9px] font-bold uppercase tracking-[0.15em] text-fg/40">
                created {new Date(u.created_at).toLocaleDateString()}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button onClick={() => resetPassword(u)} className="border-2 border-fg/80 px-2 py-1 text-[9px] font-extrabold uppercase text-fg/70" aria-label="Reset password">
                <KeyRound className="h-3.5 w-3.5" />
              </button>
              <button onClick={() => remove(u)} className="border-2 border-danger/90 p-1 text-danger" aria-label="Delete admin">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
        {rows && !rows.length && <Empty text="NO ADMINS" />}
      </div>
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-base/80 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onCancel}
    >
      <motion.div
        className={`w-full max-w-sm border-3 bg-base ${config.danger ? "border-danger" : "border-fg"}`}
        initial={{ scale: 0.94, y: 16, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.96, opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-3 border-fg/50 p-3">
          <span className={`text-xs font-extrabold uppercase tracking-[0.2em] ${config.danger ? "text-danger" : "text-fg/60"}`}>
            Confirm
          </span>
          <button onClick={onCancel} aria-label="Close" className="border-2 border-fg/80 p-1 text-fg/60 hover:border-danger hover:text-danger">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4">
          <p className="mb-2 text-sm font-extrabold uppercase">{config.title}</p>
          <p className="mb-3 text-[11px] font-medium leading-relaxed text-fg/50">{config.body}</p>
          {needsPhrase && (
            <label className="mb-3 block">
              <span className="mb-1 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.2em] text-fg/40">
                <Type className="h-3 w-3" strokeWidth={2.5} />
                Type <span className="text-danger">{config.phrase}</span> to confirm
              </span>
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoFocus
                autoComplete="off"
                className="w-full border-3 border-fg bg-base px-3 py-2 text-sm font-extrabold uppercase tracking-[0.2em] outline-none transition-[box-shadow,border-color] focus:border-danger focus:shadow-hard-acid"
              />
            </label>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={onCancel} className="border-3 border-fg/80 py-2.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg/70 hover:border-fg active:bg-fg/5">
              Cancel
            </button>
            <button
              onClick={onConfirm}
              disabled={!ok}
              className={`border-3 py-2.5 text-[10px] font-extrabold uppercase tracking-[0.15em] disabled:opacity-30 ${
                config.danger ? "border-danger bg-danger text-fg" : "border-fg bg-acid text-fg"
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

/* ---------- remove-all button (with confirm) ---------- */

function RemoveAllButton({
  resource,
  category,
  game,
  label,
  count,
  onDone,
}: {
  resource: string;
  category?: string;
  game?: string;
  label: string;
  count: number;
  onDone: () => void | Promise<void>;
}) {
  const [arm, setArm] = useState(false);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      await api.admin.purge(resource, { category, game });
      await onDone();
    } finally {
      setBusy(false);
      setArm(false);
    }
  }

  if (arm) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-danger">
          Delete all {count} {label}?
        </span>
        <button
          onClick={run}
          disabled={busy}
          className="flex items-center gap-1.5 border-3 border-danger bg-danger px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-white disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} Confirm
        </button>
        <button
          onClick={() => setArm(false)}
          disabled={busy}
          className="border-3 border-fg/40 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-fg/60 hover:border-fg disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={() => setArm(true)}
      disabled={count === 0}
      className="flex items-center gap-1.5 border-3 border-danger/70 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-danger transition hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-30"
    >
      <Trash2 className="h-3.5 w-3.5" /> Remove all
    </button>
  );
}

/* ---------- generic edit modal ---------- */

type EditField = {
  key: string;
  label: string;
  value: string;
  type?: "text" | "number" | "textarea" | "photo" | "readonly" | "select";
  placeholder?: string;
  /** Options for type "select". */
  options?: { value: string; label: string }[];
  /** Show a "changed" marker comparing to the original value. */
  original?: string;
};

/**
 * Field-driven edit dialog. Every field is shown with its current value so the
 * operator can see exactly what is being modified; changed fields are flagged.
 */
function EditModal({
  title,
  subtitle,
  fields,
  saving,
  onCancel,
  onSave,
}: {
  title: string;
  subtitle?: string;
  fields: EditField[];
  saving: boolean;
  onCancel: () => void;
  onSave: (values: Record<string, string>) => Promise<void>;
}) {
  const [values, setValues] = useState<Record<string, string>>(
    () => Object.fromEntries(fields.map((f) => [f.key, f.value])),
  );
  const [err, setErr] = useState<string | null>(null);

  async function save() {
    setSavingGuard(true);
    setErr(null);
    try {
      await onSave(values);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSavingGuard(false);
    }
  }
  const [savingGuard, setSavingGuard] = useState(false);
  const busy = saving || savingGuard;

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-base/80 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onCancel}
    >
      <motion.div
        className="flex max-h-[90dvh] w-full max-w-md flex-col border-3 border-fg bg-base"
        initial={{ scale: 0.94, y: 16, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.96, opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-3 border-fg/50 p-3">
          <div className="min-w-0">
            <span className="bg-acid px-2 py-0.5 text-[10px] font-extrabold text-fg">EDIT</span>
            <p className="mt-1 break-words text-sm font-extrabold uppercase tracking-tight">{title}</p>
            {subtitle && <p className="truncate text-[9px] font-bold uppercase tracking-[0.2em] text-fg/40">{subtitle}</p>}
          </div>
          <button onClick={onCancel} aria-label="Close" className="shrink-0 border-2 border-fg/80 p-1 text-fg/60 hover:border-danger hover:text-danger">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          {fields.map((f) => {
            const changed = f.original !== undefined && values[f.key] !== f.original;
            const cls = `${FIELD} px-3 py-2 text-sm`;
            const FieldIcon =
              f.type === "textarea" ? AlignLeft
              : f.type === "number" ? Hash
              : f.type === "photo" ? ImageIcon
              : f.type === "select" ? ListOrdered
              : f.type === "readonly" ? Lock
              : Type;
            return (
              <label key={f.key} className="block">
                <span className="mb-1 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.2em] text-fg/40">
                  <FieldIcon className="h-3 w-3" strokeWidth={2.5} />
                  {f.label}
                  {changed && <span className="text-accent">● modified</span>}
                </span>
                {f.type === "textarea" ? (
                  <textarea
                    value={values[f.key]}
                    onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                    placeholder={f.placeholder}
                    rows={3}
                    className={cls}
                  />
                ) : f.type === "photo" ? (
                  <div className="flex items-center gap-2">
                    <div className="h-14 w-14 shrink-0 overflow-hidden border-2 border-fg/80 bg-edge">
                      {values[f.key] ? (
                        <img src={values[f.key]} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-fg/20">
                          <ImageIcon className="h-5 w-5" />
                        </div>
                      )}
                    </div>
                    <PhotoField value={values[f.key]} onChange={(url) => setValues((v) => ({ ...v, [f.key]: url }))} compact />
                  </div>
                ) : f.type === "readonly" ? (
                  <p className="border-3 border-fg/30 bg-fg/5 px-3 py-2 text-sm font-bold text-fg/50">{values[f.key] || "—"}</p>
                ) : f.type === "select" ? (
                  <select
                    value={values[f.key]}
                    onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                    className={cls}
                  >
                    {(f.options ?? []).map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={values[f.key]}
                    onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                    placeholder={f.placeholder}
                    inputMode={f.type === "number" ? "numeric" : undefined}
                    className={cls}
                  />
                )}
              </label>
            );
          })}
          {err && <p className="border-3 border-danger bg-danger/10 px-3 py-2 text-[10px] font-bold uppercase text-danger">{err}</p>}
        </div>

        <div className="grid grid-cols-2 gap-2 border-t-3 border-fg/50 p-3">
          <button onClick={onCancel} className="border-3 border-fg/80 py-2.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg/70 hover:border-fg active:bg-fg/5">
            Cancel
          </button>
          <button
            onClick={save}
            disabled={busy}
            className="flex items-center justify-center gap-1.5 border-3 border-fg bg-acid py-2.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg disabled:opacity-40"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Save changes
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ---------- entries (candidates + shows + showcase content) ---------- */
function Entries({ ov, onChange }: { ov: AdminOverview | null; onChange: () => void }) {
  const [section, setSection] = useState<"people" | "shows" | "projects" | "teams" | "standings" | "brackets" | "credits">("people");
  const tabs = [
    ["people", "CANDIDATES"],
    ["shows", "PERFORMANCES"],
    ["projects", "PROJECTS"],
    ["teams", "E-SPORTS"],
    ["standings", "STANDINGS"],
    ["brackets", "BRACKETS"],
    ["credits", "CREDITS"],
  ] as const;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 border-3 border-fg sm:grid-cols-7">
        {tabs.map(([id, label], i) => (
          <button
            key={id}
            onClick={() => setSection(id)}
            className={`border-fg py-2.5 text-[10px] font-extrabold uppercase tracking-[0.15em] transition ${
              section === id ? "bg-acid text-fg" : "bg-base text-fg/50 hover:text-fg"
            } ${i < tabs.length - 1 ? "border-r-3" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>
      {section === "people" ? (
        <Candidates ov={ov} onChange={onChange} />
      ) : section === "shows" ? (
        <Performances ov={ov} onChange={onChange} />
      ) : section === "projects" ? (
        <ProjectsAdmin ov={ov} onChange={onChange} />
      ) : section === "teams" ? (
        <TeamsAdmin ov={ov} onChange={onChange} />
      ) : section === "brackets" ? (
        <BracketAdmin ov={ov} onChange={onChange} />
      ) : section === "credits" ? (
        <CreditsAdmin ov={ov} onChange={onChange} />
      ) : (
        <StandingsAdmin ov={ov} onChange={onChange} />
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
        <div className="h-12 w-12 shrink-0 overflow-hidden border-2 border-fg/80 bg-edge">
          {value ? (
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-fg/20">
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
        className="flex items-center gap-1 border-3 border-fg/80 px-2 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.15em] text-fg/70 hover:border-fg active:bg-fg/5 disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
        {value ? (compact ? "Photo" : "Change") : "Photo"}
      </button>
      {value && !compact && (
        <button type="button" onClick={() => onChange("")} className="border-3 border-danger/90 p-1.5 text-danger" aria-label="Remove photo">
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
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(() => {
    api.admin.results().then(setRows).finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, [load]);

  async function clearAll() {
    if (!confirm("RESET ALL VOTES? This wipes every ballot permanently.")) return;
    setErr(null);
    try {
      await api.admin.clearVotes();
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-fg/40">results</span>
        <button
          onClick={clearAll}
          className="flex items-center gap-1.5 border-3 border-danger px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-danger hover:bg-danger/10"
        >
          <Trash2 className="h-3.5 w-3.5" /> Reset votes
        </button>
      </div>
      {err && (
        <p className="border-3 border-danger bg-danger/10 px-2 py-1.5 text-xs font-bold uppercase text-danger">{err}</p>
      )}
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
                <span className="bg-acid px-2 py-0.5 text-[10px] font-extrabold text-fg">PIE</span>
                <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-fg/40">vote share</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {catsPresent.map((c) => (
                  <button
                    key={c}
                    onClick={() => setPieCat(c)}
                    className={`border-2 px-2 py-1 text-[9px] font-extrabold uppercase tracking-[0.15em] ${
                      activePie === c ? "border-acid bg-acid text-fg" : "border-fg/60 text-fg/50"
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
                  <span className="bg-cyan px-2 py-0.5 text-[10px] font-extrabold text-fg">SPEED</span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-fg/40">votes / time</span>
                </div>
                <div className="flex gap-1">
                  {[15, 60, 240].map((m) => (
                    <button
                      key={m}
                      onClick={() => setRange(m)}
                      className={`border-2 px-2 py-1 text-[9px] font-extrabold uppercase ${
                        range === m ? "border-cyan bg-cyan text-fg" : "border-fg/60 text-fg/50"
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
                    <span className="bg-acid px-2 py-0.5 text-xs font-extrabold text-fg">{label.slice(0, 2).toUpperCase()}</span>
                    <h2 className="text-sm font-extrabold uppercase tracking-[0.25em] text-fg">{label}</h2>
                    <span className="ml-auto tabular-nums text-[10px] font-bold uppercase tracking-[0.2em] text-fg/40">
                      {catTotal} vote{catTotal === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="space-y-3">
                    {list.map((r) => {
                      const pct = catTotal ? Math.round((r.votes / catTotal) * 100) : 0;
                      return (
                        <div key={r.target_id} className="flex items-center gap-3">
                          <div className="h-10 w-8 shrink-0 overflow-hidden border-2 border-fg/50 bg-edge">
                            {r.photo ? <img src={r.photo} alt="" className="h-full w-full object-cover" /> : null}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="mb-1 flex items-baseline justify-between gap-2 text-xs font-bold uppercase">
                              <span className="break-words text-fg/70">{r.name}</span>
                              <span className="shrink-0 tabular-nums">
                                <span className="text-accent">{r.votes}</span>
                                <span className="ml-1.5 text-fg/40">{pct}%</span>
                              </span>
                            </div>
                            <div className="h-2 border-2 border-fg/80">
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
const PIE_COLORS = ["#1f6f96", "#2f8fbb", "#ff00d4", "#fbbf24", "#f472b6", "#5aa8c9", "#0b1a26", "#fb923c"];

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
    if (a.frac >= 0.9999) return <circle key={a.target_id} cx={C} cy={C} r={R} fill={a.color} fillOpacity={0.85} stroke="#0b1a26" strokeWidth={2} />;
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
        stroke="#0b1a26"
        strokeWidth={2}
      />
    );
  });

  return (
    <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row">
      <svg viewBox="0 0 180 180" className="h-40 w-40 shrink-0">
        {arcsSvg}
        <circle cx={C} cy={C} r={R} fill="none" stroke="#0b1a26" strokeWidth={3} />
        <text x={C} y={C - 3} textAnchor="middle" className="fill-fg text-[18px] font-extrabold">{total}</text>
        <text x={C} y={C + 12} textAnchor="middle" className="fill-fg/70 text-[8px] font-bold uppercase">votes</text>
      </svg>
      <ul className="min-w-0 flex-1 space-y-1">
        {arcs.map((a) => (
          <li key={a.target_id} className="flex items-center gap-2 text-[10px] font-bold uppercase">
            <span className="h-3 w-3 shrink-0 border border-fg" style={{ background: a.color }} />
            <span className="break-words text-fg/70">{a.name}</span>
            <span className="ml-auto shrink-0 tabular-nums text-fg/40">{Math.round(a.frac * 100)}%</span>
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
          <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} stroke="#47b5ff18" strokeWidth={1} />
        ))}
        <path d={area} fill="#47b5ff22" />
        <path d={line} fill="none" stroke="#47b5ff" strokeWidth={2} strokeLinejoin="round" />
        {xy.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={1.6} fill="#47b5ff" />
        ))}
      </svg>
      <div className="mt-1 flex justify-between text-[9px] font-bold uppercase tracking-[0.15em] text-fg/30">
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
  const [song, setSong] = useState("");
  const [photo, setPhoto] = useState("");
  const [number, setNumber] = useState("");
  const isSinger = cat === "SINGER";

  async function add() {
    if (!name.trim()) return;
    await api.admin.createCandidate({
      category: cat,
      name: name.trim(),
      song: isSinger ? song.trim() : undefined,
      photo,
      sort_order: !isSinger && number.trim() ? Number(number) : undefined,
    });
    setName("");
    setSong("");
    setPhoto("");
    setNumber("");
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

  const [editing, setEditing] = useState<Candidate | null>(null);
  const [saving, setSaving] = useState(false);

  async function saveEdit(c: Candidate, values: Record<string, string>) {
    setSaving(true);
    try {
      const patch: Partial<Pick<Candidate, "name" | "song" | "photo" | "sort_order">> = {};
      if (values.name.trim() && values.name.trim() !== c.name) patch.name = values.name.trim();
      if (c.category === "SINGER") {
        if (values.song.trim() !== c.song) patch.song = values.song.trim();
      } else {
        const n = Number(values.sort_order);
        if (values.sort_order.trim() && !Number.isNaN(n) && n !== c.sort_order) patch.sort_order = n;
      }
      if (values.photo !== c.photo) patch.photo = values.photo;
      if (Object.keys(patch).length) {
        await api.admin.updateCandidate(c.id, patch);
        await onChange();
      }
      setEditing(null);
    } finally {
      setSaving(false);
    }
  }

  const list = ov?.candidates.filter((c) => c.category === cat) ?? [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {ROLE_ORDER.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`shrink-0 border-3 px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] transition ${
                cat === c ? "border-fg bg-acid text-fg" : "border-fg/80 text-fg/60"
              }`}
            >
              {categoryMeta[c].label}
            </button>
          ))}
        </div>
        <RemoveAllButton
          resource="candidates"
          category={cat}
          label={`${categoryMeta[cat].label} candidates`}
          count={list.length}
          onDone={onChange}
        />
      </div>

      <div className="grid gap-3 border-3 border-fg bg-base p-3 sm:grid-cols-2">
        <Field label={isSinger ? "Singer name" : `${categoryMeta[cat].label} name`} icon={User}>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={isSinger ? "NEW SINGER NAME" : `NEW ${categoryMeta[cat].label.toUpperCase()} NAME`}
            className={`${FIELD} px-3 py-2 text-sm font-bold uppercase`}
          />
        </Field>
        {isSinger ? (
          <Field label="Song title" icon={Play}>
            <input
              value={song}
              onChange={(e) => setSong(e.target.value)}
              placeholder="SONG TITLE"
              className={`${FIELD} px-3 py-2 text-sm font-bold uppercase`}
            />
          </Field>
        ) : (
          <Field label="Entry number" icon={Hash}>
            <input
              value={number}
              onChange={(e) => setNumber(e.target.value.replace(/[^0-9]/g, ""))}
              inputMode="numeric"
              placeholder="NUMBER"
              className={`${FIELD} px-3 py-2 text-sm font-bold`}
            />
          </Field>
        )}
        <Field label="Photo" icon={ImageIcon}>
          <PhotoField value={photo} onChange={setPhoto} />
        </Field>
        <div className="flex items-end">
          <button onClick={add} className="flex w-full items-center justify-center gap-1.5 border-3 border-fg bg-acid px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] text-fg shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none">
            <Plus className="h-4 w-4" /> ADD
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
        {list.map((c) => (
          <div key={c.id} className={`border-3 bg-base ${c.active ? "border-fg/80" : "border-fg/30 opacity-60"}`}>
            <div className="relative aspect-[3/4] bg-edge">
              {c.photo ? <img src={c.photo} alt={c.name} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-fg/15"><ImageIcon className="h-8 w-8" /></div>}
            </div>
            <div className="p-2">
              <p className="break-words text-xs font-extrabold uppercase">{c.name}</p>
              <p className="truncate text-[9px] font-bold uppercase tracking-[0.15em] text-fg/40">
                {c.category === "SINGER" ? c.song || "no song" : c.sort_order ? `#${String(c.sort_order).padStart(2, "0")}` : "no number"}
              </p>
              <div className="mt-1.5 flex items-center gap-1.5">
                <button
                  onClick={() => toggle(c)}
                  className={`flex items-center gap-1 border-2 px-1.5 py-1 text-[8px] font-extrabold uppercase ${c.active ? "border-cyan text-accent" : "border-fg/60 text-fg/50"}`}
                >
                  {c.active ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                  {c.active ? "LIVE" : "OFF"}
                </button>
                <button onClick={() => setEditing(c)} className="ml-auto border-2 border-fg/80 p-1 text-fg/70 active:bg-fg/5" aria-label="Edit">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => remove(c)} className="border-2 border-danger/90 p-1 text-danger active:bg-danger/10" aria-label="Delete">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
        {!list.length && <div className="col-span-full"><Empty text="NO CANDIDATES IN THIS CATEGORY" /></div>}
      </div>

      <AnimatePresence>
        {editing && (
          <EditModal
            key={editing.id}
            title={editing.name}
            subtitle={categoryMeta[editing.category].label}
            saving={saving}
            onCancel={() => setEditing(null)}
            onSave={(v) => saveEdit(editing, v)}
            fields={[
              { key: "name", label: "Name", value: editing.name, original: editing.name },
              ...(editing.category === "SINGER"
                ? [{ key: "song", label: "Song title", value: editing.song, original: editing.song, placeholder: "Song title" }]
                : [{ key: "sort_order", label: "Entry number", value: editing.sort_order ? String(editing.sort_order) : "", original: editing.sort_order ? String(editing.sort_order) : "", type: "number" as const }]),
              { key: "photo", label: "Photo", value: editing.photo, original: editing.photo, type: "photo" as const },
            ]}
          />
        )}
      </AnimatePresence>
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

  const [editing, setEditing] = useState<Performance | null>(null);
  const [saving, setSaving] = useState(false);

  async function saveEdit(p: Performance, values: Record<string, string>) {
    setSaving(true);
    try {
      const patch: Partial<Pick<Performance, "name" | "photo">> = {};
      if (values.name.trim() && values.name.trim() !== p.name) patch.name = values.name.trim();
      if (values.photo !== p.photo) patch.photo = values.photo;
      if (Object.keys(patch).length) {
        await api.admin.updatePerf(p.id, patch);
        await onChange();
      }
      setEditing(null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <RemoveAllButton resource="performances" label="performances" count={ov?.performances.length ?? 0} onDone={onChange} />
      </div>
      <div className="grid gap-3 border-3 border-fg bg-base p-3 sm:grid-cols-[1fr_auto_auto]">
        <Field label="Performance name" icon={Star}>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
            placeholder="NEW PERFORMANCE NAME"
            className={`${FIELD} px-3 py-2 text-sm font-bold uppercase`}
          />
        </Field>
        <Field label="Photo" icon={ImageIcon}>
          <PhotoField value={photo} onChange={setPhoto} />
        </Field>
        <div className="flex items-end">
          <button onClick={add} className="flex w-full items-center justify-center gap-1.5 border-3 border-fg bg-acid px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] text-fg shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none">
            <Plus className="h-4 w-4" /> ADD
          </button>
        </div>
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
            onEdit={() => setEditing(p)}
          />
        ))}
        {!ov?.performances.length && (
          <div className="col-span-full">
            <Empty text="NO PERFORMANCES" />
          </div>
        )}
      </div>

      <AnimatePresence>
        {editing && (
          <EditModal
            key={editing.id}
            title={editing.name}
            subtitle="Performance"
            saving={saving}
            onCancel={() => setEditing(null)}
            onSave={(v) => saveEdit(editing, v)}
            fields={[
              { key: "name", label: "Name", value: editing.name, original: editing.name },
              { key: "photo", label: "Photo", value: editing.photo, original: editing.photo, type: "photo" },
            ]}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function PerformanceCard({
  perf,
  onToggle,
  onDelete,
  onPhoto,
  onEdit,
}: {
  perf: Performance;
  onToggle: () => void;
  onDelete: () => void;
  onPhoto: (url: string) => Promise<void>;
  onEdit: () => void;
}) {
  return (
    <div className={`flex flex-col border-3 bg-base ${perf.active ? "border-fg/80" : "border-fg/30 opacity-60"}`}>
      {/* Photo */}
      <div className="relative aspect-[4/3] w-full bg-edge">
        {perf.photo ? (
          <img src={perf.photo} alt={perf.name} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-fg/15">
            <ImageIcon className="h-8 w-8" />
          </div>
        )}
        <span
          className={`absolute left-2 top-2 border-2 px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.15em] ${
            perf.active ? "border-fg bg-acid text-fg" : "border-fg/80 bg-base text-fg/50"
          }`}
        >
          {perf.active ? "● LIVE" : "○ HIDDEN"}
        </span>
      </div>

      <div className="p-2">
        <p className={`break-words text-sm font-extrabold uppercase ${perf.active ? "text-fg" : "text-fg/40 line-through"}`}>
          {perf.name}
        </p>
        <div className="mt-2 flex items-center gap-1.5">
          <PhotoField value={perf.photo} onChange={(url) => void onPhoto(url)} compact />
          <button
            onClick={onToggle}
            className={`border-3 px-2 py-1 text-[9px] font-extrabold uppercase tracking-[0.1em] ${perf.active ? "border-cyan text-accent" : "border-fg/60 text-fg/50"}`}
          >
            {perf.active ? "HIDE" : "SHOW"}
          </button>
          <button onClick={onEdit} className="ml-auto border-3 border-fg/80 p-1.5 text-fg/70 active:bg-fg/5" aria-label="Edit">
            <Pencil className="h-4 w-4" />
          </button>
          <button onClick={onDelete} className="border-3 border-danger/90 p-1.5 text-danger active:bg-danger/10" aria-label="Delete">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- projects (showcase, display only) ---------- */
function ProjectsAdmin({ ov, onChange }: { ov: AdminOverview | null; onChange: () => void }) {
  const [name, setName] = useState("");
  const [team, setTeam] = useState("");
  const [description, setDescription] = useState("");
  const [members, setMembers] = useState("");
  const [cover, setCover] = useState("");

  async function add() {
    if (!name.trim()) return;
    await api.admin.createProject({ name: name.trim(), team: team.trim(), description: description.trim(), members: members.trim(), cover_photo: cover, photos: [] });
    setName("");
    setTeam("");
    setDescription("");
    setMembers("");
    setCover("");
    await onChange();
  }

  async function remove(p: Project) {
    if (!confirm(`DELETE project ${p.name}?`)) return;
    await api.admin.deleteProject(p.id);
    await onChange();
  }

  async function toggle(p: Project) {
    await api.admin.updateProject(p.id, { active: !p.active });
    await onChange();
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <RemoveAllButton resource="projects" label="projects" count={ov?.projects.length ?? 0} onDone={onChange} />
      </div>
      <div className="grid gap-3 border-3 border-fg bg-base p-3 sm:grid-cols-2">
        <Field label="Project name" icon={FileText}>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="PROJECT NAME"
            className={`${FIELD} px-3 py-2 text-sm font-bold uppercase`}
          />
        </Field>
        <Field label="Team / authors" icon={Users}>
          <input
            value={team}
            onChange={(e) => setTeam(e.target.value)}
            placeholder="TEAM / AUTHORS"
            className={`${FIELD} px-3 py-2 text-sm`}
          />
        </Field>
        <Field label="Description" icon={AlignLeft} className="sm:col-span-2">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="DESCRIPTION"
            rows={2}
            className={`${FIELD} px-3 py-2 text-sm`}
          />
        </Field>
        <Field label="Members" icon={User} hint="one per line: name | year | roll (MKPT-0000)" className="sm:col-span-2">
          <textarea
            value={members}
            onChange={(e) => setMembers(e.target.value)}
            placeholder="MEMBERS — one per line: name | year | roll (MKPT-0000)"
            rows={3}
            className={`${FIELD} px-3 py-2 text-sm`}
          />
        </Field>
        <div className="flex items-end gap-2 sm:col-span-2">
          <Field label="Cover photo" icon={ImageIcon}>
            <PhotoField value={cover} onChange={setCover} />
          </Field>
          <button onClick={add} className="ml-auto flex items-center justify-center gap-1.5 border-3 border-fg bg-acid px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] text-fg shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none">
            <Plus className="h-4 w-4" /> ADD PROJECT
          </button>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {ov?.projects.map((p) => (
          <ProjectAdminCard key={p.id} project={p} onToggle={() => toggle(p)} onDelete={() => remove(p)} onChange={onChange} />
        ))}
        {!ov?.projects.length && (
          <div className="col-span-full">
            <Empty text="NO PROJECTS" />
          </div>
        )}
      </div>
    </div>
  );
}

function ProjectAdminCard({
  project,
  onToggle,
  onDelete,
  onChange,
}: {
  project: Project;
  onToggle: () => void;
  onDelete: () => void;
  onChange: () => void;
}) {
  const [busy, setBusy] = useState(false);

  async function setPhotos(photos: string[]) {
    await api.admin.updateProject(project.id, { photos });
    await onChange();
  }

  async function addPhotos(files: FileList) {
    setBusy(true);
    try {
      const urls: string[] = [];
      for (const f of Array.from(files)) {
        const r = await api.admin.upload(f);
        urls.push(r.photo);
      }
      await setPhotos([...project.photos, ...urls]);
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto(src: string) {
    await setPhotos(project.photos.filter((s) => s !== src));
  }

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  async function saveEdit(values: Record<string, string>) {
    setSaving(true);
    try {
      const patch: Partial<Project> = {};
      if (values.name.trim() && values.name.trim() !== project.name) patch.name = values.name.trim();
      if (values.team.trim() !== project.team) patch.team = values.team.trim();
      if (values.description.trim() !== project.description) patch.description = values.description.trim();
      if (values.members.trim() !== project.members) patch.members = values.members.trim();
      if (values.cover_photo !== project.cover_photo) patch.cover_photo = values.cover_photo;
      if (Object.keys(patch).length) {
        await api.admin.updateProject(project.id, patch);
        await onChange();
      }
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  const galleryRef = useRef<HTMLInputElement>(null);

  return (
    <div className={`flex flex-col border-3 bg-base ${project.active ? "border-fg/80" : "border-fg/30 opacity-60"}`}>
      <div className="relative aspect-[16/10] w-full bg-edge">
        {project.cover_photo ? (
          <img src={project.cover_photo} alt={project.name} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-fg/15">
            <ImageIcon className="h-8 w-8" />
          </div>
        )}
      </div>
      <div className="p-2">
        <p className="break-words text-sm font-extrabold uppercase text-fg">{project.name}</p>
        <p className="truncate text-[9px] font-bold uppercase tracking-[0.15em] text-fg/40">{project.team || "—"}</p>

        {/* Gallery */}
        <div className="mt-2">
          <div className="mb-1 flex items-center gap-1.5">
            <span className="text-[8px] font-bold uppercase tracking-[0.15em] text-fg/40">
              Gallery {project.photos.length}/7
            </span>
            <button
              onClick={() => galleryRef.current?.click()}
              disabled={busy || project.photos.length >= 7}
              className="ml-auto flex items-center gap-1 border-2 border-fg/60 px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.1em] text-fg/60 hover:border-fg disabled:opacity-40"
            >
              {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />} Photos
            </button>
            <input
              ref={galleryRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => e.target.files && addPhotos(e.target.files)}
            />
          </div>
          <div className="grid grid-cols-4 gap-1">
            {project.photos.map((src) => (
              <div key={src} className="group relative aspect-square overflow-hidden border-2 border-fg/40 bg-edge">
                <img src={src} alt="" className="h-full w-full object-cover" />
                <button
                  onClick={() => removePhoto(src)}
                  className="absolute right-0 top-0 border border-danger bg-base/90 p-0.5 text-danger"
                  aria-label="Remove photo"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-2 flex items-center gap-1.5">
          <button
            onClick={onToggle}
            className={`border-3 px-2 py-1 text-[9px] font-extrabold uppercase tracking-[0.1em] ${project.active ? "border-cyan text-accent" : "border-fg/60 text-fg/50"}`}
          >
            {project.active ? "HIDE" : "SHOW"}
          </button>
          <button onClick={() => setEditing(true)} className="ml-auto border-3 border-fg/80 p-1.5 text-fg/70 active:bg-fg/5" aria-label="Edit">
            <Pencil className="h-4 w-4" />
          </button>
          <button onClick={onDelete} className="border-3 border-danger/90 p-1.5 text-danger active:bg-danger/10" aria-label="Delete">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {editing && (
          <EditModal
            title={project.name}
            subtitle="Project"
            saving={saving}
            onCancel={() => setEditing(false)}
            onSave={saveEdit}
            fields={[
              { key: "name", label: "Project name", value: project.name, original: project.name },
              { key: "team", label: "Team / authors", value: project.team, original: project.team },
              { key: "description", label: "Description", value: project.description, original: project.description, type: "textarea" },
              { key: "members", label: "Members", value: project.members, original: project.members, type: "textarea", placeholder: "name | year | roll (MKPT-0000), one per line" },
              { key: "cover_photo", label: "Cover photo", value: project.cover_photo, original: project.cover_photo, type: "photo" },
            ]}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- e-sports teams (showcase, display only) ---------- */
function TeamsAdmin({ ov, onChange }: { ov: AdminOverview | null; onChange: () => void }) {
  const [name, setName] = useState("");
  const [game, setGame] = useState<string>(ESPORTS_GAMES[0].name);
  const [members, setMembers] = useState("");
  const [logo, setLogo] = useState("");
  const [roster, setRoster] = useState("");
  const [won, setWon] = useState("");
  const [lost, setLost] = useState("");
  const [points, setPoints] = useState("");
  const [semester, setSemester] = useState("");
  const [realNames, setRealNames] = useState("");
  const [roles, setRoles] = useState<string[]>([]);
  const [league, setLeague] = useState("");
  const solo = ESPORTS_GAMES.find((g) => g.name === game)?.solo ?? false;
  const isChess = game === "Magic Chess: Go Go";
  const isMlbb = game === "Mobile Legends: Bang Bang";

  // Filter the entry list by game type.
  const [filterGame, setFilterGame] = useState<string>("");
  const teamList = (ov?.esports_teams ?? []).filter((t) => !filterGame || t.game === filterGame);

  async function add() {
    if (!name.trim() || !game) return;
    const playerList: EsportsPlayer[] = isMlbb
      ? (() => {
          const names = splitList(members);
          const reals = splitList(realNames);
          return names.map((n, i) => ({ name: n, real_name: reals[i] ?? "", role: roles[i] ?? "" }));
        })()
      : [];
    await api.admin.createTeam({
      name: name.trim(),
      game,
      members: members.trim(),
      logo,
      roster_photo: solo ? "" : roster,
      won: Number(won) || 0,
      lost: Number(lost) || 0,
      points: Number(points) || 0,
      commander: "",
      game_number: "",
      semester: isChess ? semester.trim() : "",
      players: playerList,
      league: isMlbb ? league.trim() : "",
    });
    setName("");
    setGame(ESPORTS_GAMES[0].name);
    setMembers("");
    setLogo("");
    setRoster("");
    setWon("");
    setLost("");
    setPoints("");
    setSemester("");
    setRealNames("");
    setRoles([]);
    setLeague("");
    await onChange();
  }

  async function remove(t: EsportsTeam) {
    if (!confirm(`DELETE team ${t.name}?`)) return;
    await api.admin.deleteTeam(t.id);
    await onChange();
  }

  async function toggle(t: EsportsTeam) {
    await api.admin.updateTeam(t.id, { active: !t.active });
    await onChange();
  }

  const [editing, setEditing] = useState<EsportsTeam | null>(null);
  const [saving, setSaving] = useState(false);

  async function saveEdit(t: EsportsTeam, values: Record<string, string>) {
    setSaving(true);
    try {
      const patch: Partial<EsportsTeam> = {};
      if (values.name?.trim() && values.name.trim() !== t.name) patch.name = values.name.trim();
      if ((values.game ?? "").trim() !== t.game) patch.game = (values.game ?? "").trim();
      if ((values.members ?? "").trim() !== t.members) patch.members = (values.members ?? "").trim();
      if (values.logo !== t.logo) patch.logo = values.logo;
      if (values.roster_photo !== undefined && values.roster_photo !== t.roster_photo) patch.roster_photo = values.roster_photo;
      if ((Number(values.won) || 0) !== t.won) patch.won = Number(values.won) || 0;
      if ((Number(values.lost) || 0) !== t.lost) patch.lost = Number(values.lost) || 0;
      if ((Number(values.points) || 0) !== t.points) patch.points = Number(values.points) || 0;
      if ((values.semester ?? "").trim() !== t.semester) patch.semester = (values.semester ?? "").trim();
      if ((values.league ?? "").trim() !== t.league) patch.league = (values.league ?? "").trim();
      // MLBB: rebuild the structured player list from the names / real names /
      // roles blobs (matched by order).
      if (t.game === "Mobile Legends: Bang Bang") {
        const names = splitList(values.members ?? t.members);
        const reals = splitList(values.real_names ?? "");
        const rls = splitList(values.roles ?? "");
        patch.players = names.map((n, i) => ({ name: n, real_name: reals[i] ?? "", role: rls[i] ?? "" }));
      }
      if (Object.keys(patch).length) {
        await api.admin.updateTeam(t.id, patch);
        await onChange();
      }
      setEditing(null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 border-3 border-fg bg-base p-3 sm:grid-cols-2">
        <Field label={isChess ? "In-game name" : "Team name"} icon={Users}>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={isChess ? "IN-GAME NAME" : "TEAM NAME"}
            className={`${FIELD} px-3 py-2 text-sm font-bold uppercase`}
          />
        </Field>
        <Field label="Game" icon={Gamepad2}>
          <select
            value={game}
            onChange={(e) => setGame(e.target.value)}
            className={`${FIELD} px-3 py-2 text-sm font-bold`}
          >
            {ESPORTS_GAMES.map((g) => (
              <option key={g.name} value={g.name}>
                {g.short}{g.solo ? " (solo)" : " (team)"}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label={isChess ? "Name" : isMlbb ? "In-game names" : "Members"}
          icon={Users}
          hint={isMlbb ? "comma or newline separated" : undefined}
          className="sm:col-span-2"
        >
          <textarea
            value={members}
            onChange={(e) => setMembers(e.target.value)}
            placeholder={isChess ? "NAME" : isMlbb ? "IN-GAME NAMES (comma or newline separated)" : solo ? "PLAYER NAME" : "ROSTER (comma or newline separated, up to 5)"}
            rows={2}
            className={`${FIELD} px-3 py-2 text-sm`}
          />
        </Field>
        {isMlbb ? (
          <Field label="Real names" icon={User} hint="comma or newline separated, matched by order" className="sm:col-span-2">
            <textarea
              value={realNames}
              onChange={(e) => setRealNames(e.target.value)}
              placeholder="REAL NAMES (comma or newline separated, matched by order)"
              rows={2}
              className={`${FIELD} px-3 py-2 text-sm`}
            />
          </Field>
        ) : null}
        {isChess ? null : (
          <div className="grid grid-cols-3 gap-2 sm:col-span-2">
            <Field label="Won" icon={Trophy}>
              <input
                value={won}
                onChange={(e) => setWon(e.target.value)}
                inputMode="numeric"
                placeholder="W"
                className={`${FIELD} px-3 py-2 text-sm font-bold`}
              />
            </Field>
            <Field label="Lost" icon={Flag}>
              <input
                value={lost}
                onChange={(e) => setLost(e.target.value)}
                inputMode="numeric"
                placeholder="L"
                className={`${FIELD} px-3 py-2 text-sm font-bold`}
              />
            </Field>
            <Field label="Points" icon={Medal}>
              <input
                value={points}
                onChange={(e) => setPoints(e.target.value)}
                inputMode="numeric"
                placeholder="PTS"
                className={`${FIELD} px-3 py-2 text-sm font-bold`}
              />
            </Field>
          </div>
        )}
        {isChess ? (
          <Field label="Semester" icon={CalendarDays} className="sm:col-span-2">
            <input
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              placeholder="SEMESTER"
              className={`${FIELD} px-3 py-2 text-sm`}
            />
          </Field>
        ) : null}
        {isMlbb ? (
          <>
            {splitList(members).length ? (
              <div className="space-y-2 border-3 border-fg/40 bg-input/40 p-2 sm:col-span-2">
                <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.2em] text-fg/50">
                  <ListOrdered className="h-3 w-3" strokeWidth={2.5} /> Roles — per in-game name
                </p>
                {splitList(members).map((n, i) => (
                  <div key={`${n}-${i}`} className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 break-words text-sm font-bold uppercase text-fg">{n}</span>
                    <select
                      value={roles[i] ?? ""}
                      onChange={(e) => {
                        const next = [...roles];
                        next[i] = e.target.value;
                        setRoles(next);
                      }}
                      className="w-36 shrink-0 border-3 border-fg bg-base px-2 py-1.5 text-sm font-bold outline-none transition-[box-shadow,border-color] focus:border-fg/40 focus:shadow-hard-acid"
                    >
                      <option value="">ROLE —</option>
                      {MLBB_ROLES.map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            ) : null}
            <Field label="League" icon={Layers} className="sm:col-span-2">
              <select
                value={league}
                onChange={(e) => setLeague(e.target.value)}
                className={`${FIELD} px-3 py-2 text-sm font-bold`}
              >
                <option value="">LEAGUE — (unassigned)</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </Field>
          </>
        ) : null}
        <div className="flex flex-wrap items-end gap-3 sm:col-span-2">
          <Field label={solo ? "Player photo" : "Logo"} icon={ImageIcon}>
            <PhotoField value={logo} onChange={setLogo} compact />
          </Field>
          {solo ? null : (
            <Field label="Roster" icon={ImageIcon}>
              <PhotoField value={roster} onChange={setRoster} compact />
            </Field>
          )}
          <button onClick={add} className="ml-auto flex items-center justify-center gap-1.5 border-3 border-fg bg-acid px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] text-fg shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none">
            <Plus className="h-4 w-4" /> ADD TEAM
          </button>
        </div>
      </div>

      {/* Game filter + remove-all, sitting directly above the entry list. */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {[{ name: "", short: "ALL" }, ...ESPORTS_GAMES].map((g) => (
            <button
              key={g.name || "all"}
              onClick={() => setFilterGame(g.name)}
              className={`border-3 px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] transition ${
                filterGame === g.name ? "border-fg bg-acid text-fg" : "border-fg/80 text-fg/60 hover:text-fg"
              }`}
            >
              {g.short}
            </button>
          ))}
        </div>
        <RemoveAllButton resource="teams" game={filterGame || undefined} label="e-sports entries" count={teamList.length} onDone={onChange} />
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {teamList.map((t) => (
          <div key={t.id} className={`flex flex-col border-3 bg-base ${t.active ? "border-fg/80" : "border-fg/30 opacity-60"}`}>
            <div className="relative aspect-video w-full bg-edge">
              {t.logo ? (
                <img src={t.logo} alt={t.name} className="h-full w-full object-cover" loading="lazy" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-fg/15">
                  <ImageIcon className="h-8 w-8" />
                </div>
              )}
            </div>
            <div className="p-2">
              <p className="break-words text-sm font-extrabold uppercase text-fg">{t.name}</p>
              <p className="truncate text-[9px] font-bold uppercase tracking-[0.15em] text-fg/40">{t.game || "—"}{t.league ? ` · ${t.league}` : ""}</p>
              <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.15em] text-fg/60">
                W {t.won} · L {t.lost} · PTS {t.points}
              </p>
              {t.game === "Mobile Legends: Bang Bang" ? (
                <p className="break-words text-[9px] font-bold uppercase tracking-[0.15em] text-fg/40">
                  {(t.players ?? []).map((p) => p.role).filter(Boolean).join(" · ") || "—"}
                </p>
              ) : t.commander || t.game_number || t.semester ? (
                <p className="break-words text-[9px] font-bold uppercase tracking-[0.15em] text-fg/40">
                  {[t.semester, t.commander, t.game_number].filter(Boolean).join(" · ")}
                </p>
              ) : null}
              <div className="mt-2 flex items-center gap-1.5">
                <button
                  onClick={() => toggle(t)}
                  className={`border-3 px-2 py-1 text-[9px] font-extrabold uppercase tracking-[0.1em] ${t.active ? "border-cyan text-accent" : "border-fg/60 text-fg/50"}`}
                >
                  {t.active ? "HIDE" : "SHOW"}
                </button>
                <button onClick={() => setEditing(t)} className="ml-auto border-3 border-fg/80 p-1.5 text-fg/70 active:bg-fg/5" aria-label="Edit">
                  <Pencil className="h-4 w-4" />
                </button>
                <button onClick={() => remove(t)} className="border-3 border-danger/90 p-1.5 text-danger active:bg-danger/10" aria-label="Delete">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
        {!teamList.length && (
          <div className="col-span-full">
            <Empty text="NO E-SPORTS TEAMS" />
          </div>
        )}
      </div>

      <AnimatePresence>
        {editing && (
          <EditModal
            key={editing.id}
            title={editing.name}
            subtitle="E-Sports team"
            saving={saving}
            onCancel={() => setEditing(null)}
            onSave={(v) => saveEdit(editing, v)}
            fields={[
              { key: "name", label: editing.game === "Magic Chess: Go Go" ? "In-game name" : "Team name", value: editing.name, original: editing.name },
              { key: "game", label: "Game", value: editing.game, original: editing.game, type: "select", options: ESPORTS_GAMES.map((g) => ({ value: g.name, label: g.short })) },
              { key: "members", label: editing.game === "Magic Chess: Go Go" ? "Name" : editing.game === "Mobile Legends: Bang Bang" ? "In-game names" : "Members", value: editing.members, original: editing.members, type: "textarea", placeholder: "comma or newline separated" },
              { key: "won", label: "Won", value: String(editing.won), original: String(editing.won), type: "number" },
              { key: "lost", label: "Lost", value: String(editing.lost), original: String(editing.lost), type: "number" },
              { key: "points", label: "Points", value: String(editing.points), original: String(editing.points), type: "number" },
              ...(editing.game === "Magic Chess: Go Go"
                ? [
                    { key: "semester", label: "Semester", value: editing.semester, original: editing.semester },
                  ]
                : []),
              ...(editing.game === "Mobile Legends: Bang Bang"
                ? [
                    {
                      key: "real_names",
                      label: "Real names",
                      value: (editing.players ?? []).map((p) => p.real_name).join(", "),
                      original: (editing.players ?? []).map((p) => p.real_name).join(", "),
                      type: "textarea" as const,
                      placeholder: "comma or newline separated, matched by order",
                    },
                    {
                      key: "roles",
                      label: "Roles",
                      value: (editing.players ?? []).map((p) => p.role).join(", "),
                      original: (editing.players ?? []).map((p) => p.role).join(", "),
                      type: "textarea" as const,
                      placeholder: `e.g. ${MLBB_ROLES.join(", ")}`,
                    },
                    {
                      key: "league",
                      label: "League",
                      value: editing.league,
                      original: editing.league,
                      type: "select" as const,
                      options: [
                        { value: "", label: "— (unassigned)" },
                        { value: "Male", label: "Male" },
                        { value: "Female", label: "Female" },
                      ],
                    },
                  ]
                : []),
              { key: "logo", label: ESPORTS_GAMES.find((g) => g.name === editing.game)?.solo ? "Player photo" : "Logo", value: editing.logo, original: editing.logo, type: "photo" },
              ...(ESPORTS_GAMES.find((g) => g.name === editing.game)?.solo
                ? []
                : [{ key: "roster_photo", label: "Roster photo", value: editing.roster_photo, original: editing.roster_photo, type: "photo" as const }]),
            ]}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- standings (manual, per game + stage) ---------- */
function StandingsAdmin({ ov, onChange }: { ov: AdminOverview | null; onChange: () => void }) {
  const [filterGame, setFilterGame] = useState<string>("");
  const rows = (ov?.standings ?? []).filter((s) => !filterGame || s.game === filterGame);

  const filterBar = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap gap-2">
        {[{ name: "", short: "ALL" }, ...ESPORTS_GAMES].map((g) => (
          <button
            key={g.name || "all"}
            onClick={() => setFilterGame(g.name)}
            className={`border-3 px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] transition ${
              filterGame === g.name ? "border-fg bg-acid text-fg" : "border-fg/80 text-fg/60 hover:text-fg"
            }`}
          >
            {g.short}
          </button>
        ))}
      </div>
      <RemoveAllButton resource="standings" label="standings rows" count={rows.length} onDone={onChange} />
    </div>
  );

  return (
    <StandingsAdminBody
      onChange={onChange}
      rows={rows}
      teams={ov?.esports_teams ?? []}
      filterBar={filterBar}
    />
  );
}

function StandingsAdminBody({
  onChange,
  rows,
  teams,
  filterBar,
}: {
  onChange: () => void;
  rows: Standing[];
  teams: EsportsTeam[];
  filterBar?: React.ReactNode;
}) {
  const empty = {
    team: "",
    game: ESPORTS_GAMES[0].name as string,
    stage: "group",
    played: "",
    won: "",
    lost: "",
    points: "",
    game1: "",
    game2: "",
    game3: "",
  };
  const [form, setForm] = useState(empty);

  const isChessForm = form.game === "Magic Chess: Go Go";
  const isEfootballForm = form.game === "eFootball";
  const useStages = isChessForm || isEfootballForm;
  // Games whose standings rows are per-player picks from a dropdown.
  const usePlayerSelect = isChessForm || isEfootballForm;

  // Ordered in-game names of the players entered for the selected game. Used to
  // pick a standing's player from a dropdown instead of typing a free name.
  const playerOptions = teams
    .filter((t) => t.game === form.game)
    .map((t) => t.name)
    .filter((n, i, all) => n && all.indexOf(n) === i);

  async function add() {
    if (!form.team.trim()) return;
    await api.admin.createStanding({
      team: form.team.trim(),
      game: form.game,
      stage: form.stage,
      played: Number(form.played) || 0,
      won: Number(form.won) || 0,
      lost: Number(form.lost) || 0,
      points: Number(form.points) || 0,
      game1: Number(form.game1) || 0,
      game2: Number(form.game2) || 0,
      game3: Number(form.game3) || 0,
    });
    setForm({ ...empty, game: form.game, stage: form.stage });
    await onChange();
  }

  async function remove(s: Standing) {
    if (!confirm(`DELETE standing row ${s.team}?`)) return;
    await api.admin.deleteStanding(s.id);
    await onChange();
  }

  type NumField = "played" | "won" | "lost" | "points" | "game1" | "game2" | "game3";
  async function patch(s: Standing, field: NumField, v: string) {
    const n = Number(v);
    if (Number.isNaN(n) || n === s[field]) return;
    await api.admin.updateStanding(s.id, { [field]: n });
    await onChange();
  }

  const num = (k: keyof typeof form) => ({
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value.replace(/\D+/g, "") }),
    inputMode: "numeric" as const,
    placeholder: "",
    className: `${FIELD} px-2 py-2 text-sm font-bold`,
  });

  const scoreHeads = isChessForm ? ["G1", "G2", "G3", "Pts"] : ["P", "W", "L", "Pts"];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 border-3 border-fg bg-base p-3 sm:grid-cols-6">
        <Field label="Game" icon={Gamepad2} className="col-span-2">
          <select
            value={form.game}
            onChange={(e) => setForm({ ...form, game: e.target.value, stage: e.target.value === "Magic Chess: Go Go" || e.target.value === "eFootball" ? "A" : "group" })}
            className={`${FIELD} px-2 py-2 text-sm font-bold`}
          >
            {ESPORTS_GAMES.map((g) => (
              <option key={g.name} value={g.name}>{g.short}</option>
            ))}
          </select>
        </Field>
        <Field label="Stage" icon={Layers} className="col-span-2">
          <select
            value={form.stage}
            onChange={(e) => setForm({ ...form, stage: e.target.value })}
            disabled={!useStages}
            className={`${FIELD} px-2 py-2 text-sm font-bold`}
          >
            {useStages ? (
              <>
                <option value="A">GROUP A</option>
                <option value="B">GROUP B</option>
                <option value="final">FINAL</option>
              </>
            ) : (
              <option value="group">STAGE — group</option>
            )}
          </select>
        </Field>
        {usePlayerSelect ? (
          <Field label="Player" icon={User} className="col-span-2">
            <select
              value={form.team}
              onChange={(e) => setForm({ ...form, team: e.target.value })}
              className={`${FIELD} px-2 py-2 text-sm font-bold uppercase`}
            >
              <option value="">PLAYER — (select)</option>
              {playerOptions.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </Field>
        ) : (
          <Field label="Team / player" icon={Users} className="col-span-2">
            <input
              value={form.team}
              onChange={(e) => setForm({ ...form, team: e.target.value })}
              placeholder="TEAM / PLAYER"
              className={`${FIELD} px-2 py-2 text-sm font-bold uppercase`}
            />
          </Field>
        )}
        {isChessForm ? (
          <>
            <Field label="G1" icon={Hash}><input {...num("game1")} /></Field>
            <Field label="G2" icon={Hash}><input {...num("game2")} /></Field>
            <Field label="G3" icon={Hash}><input {...num("game3")} /></Field>
            <Field label="Pts" icon={Medal}><input {...num("points")} /></Field>
          </>
        ) : (
          <>
            <Field label="Played" icon={Hash}><input {...num("played")} /></Field>
            <Field label="Won" icon={Trophy}><input {...num("won")} /></Field>
            <Field label="Lost" icon={Flag}><input {...num("lost")} /></Field>
            <Field label="Pts" icon={Medal}><input {...num("points")} /></Field>
          </>
        )}
        <button onClick={add} className="col-span-2 flex items-center justify-center gap-1.5 border-3 border-fg bg-acid px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] text-fg shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none sm:col-span-6">
          <Plus className="h-4 w-4" /> ADD ROW
        </button>
      </div>

      {filterBar}

      <div className="overflow-x-auto border-3 border-fg bg-base">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="border-b-3 border-fg bg-fg text-white">
              <th className="px-3 py-2 text-[10px] font-extrabold uppercase">Game</th>
              <th className="px-3 py-2 text-[10px] font-extrabold uppercase">Stage</th>
              <th className="px-3 py-2 text-[10px] font-extrabold uppercase">Team</th>
              {scoreHeads.map((h) => (
                <th key={h} className="px-2 py-2 text-center text-[10px] font-extrabold uppercase">{h}</th>
              ))}
              <th className="px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => {
              const chessRow = s.game === "Magic Chess: Go Go";
              const cols: NumField[] = chessRow ? ["game1", "game2", "game3", "points"] : ["played", "won", "lost", "points"];
              return (
                <tr key={s.id} className="border-b-2 border-fg/20 last:border-b-0">
                  <td className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-fg/50">{s.game || "—"}</td>
                  <td className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-fg/50">{s.stage || "group"}</td>
                  <td className="px-3 py-1.5 text-sm font-extrabold uppercase text-fg">{s.team}</td>
                  {cols.map((f) => (
                    <td key={f} className="px-1 py-1.5">
                      <input
                        defaultValue={s[f]}
                        onBlur={(e) => patch(s, f, e.target.value)}
                        inputMode="numeric"
                        className="w-12 border-3 border-fg bg-base px-1 py-1 text-center text-sm font-bold outline-none transition-[box-shadow,border-color] focus:border-fg/40 focus:shadow-hard-acid"
                      />
                    </td>
                  ))}
                  <td className="px-2 py-1.5 text-right">
                    <button onClick={() => remove(s)} className="border-2 border-danger/90 p-1 text-danger" aria-label="Delete row">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
            {!rows.length && (
              <tr>
                <td colSpan={8} className="p-4">
                  <Empty text="NO STANDINGS ROWS" />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------- e-sports brackets (manual matchups, display only) ---------- */
function BracketAdmin({ ov, onChange }: { ov: AdminOverview | null; onChange: () => void }) {
  const empty = {
    game: ESPORTS_GAMES[0].name as string,
    league: "",
    side: "upper",
    round: "1",
    slot: "0",
    team_a: "",
    team_b: "",
    score_a: "0",
    score_b: "0",
  };
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<EsportsBracket | null>(null);
  const [saving, setSaving] = useState(false);

  // Game filter for the match list.
  const [filterGame, setFilterGame] = useState<string>("");
  const bracketList = (ov?.brackets ?? []).filter((b) => !filterGame || b.game === filterGame);

  const isMlbb = form.game === "Mobile Legends: Bang Bang";
  const isEfootball = form.game === "eFootball";
  const useSide = isMlbb || isEfootball;

  async function add() {
    await api.admin.createBracket({
      game: form.game,
      league: isMlbb ? form.league : "",
      side: useSide ? form.side : "upper",
      round: Number(form.round) || 1,
      slot: Number(form.slot) || 0,
      team_a: form.team_a.trim(),
      team_b: form.team_b.trim(),
      score_a: Number(form.score_a) || 0,
      score_b: Number(form.score_b) || 0,
    });
    setForm({ ...empty, game: form.game });
    await onChange();
  }

  async function remove(b: EsportsBracket) {
    if (!confirm(`DELETE match ${b.team_a || "TBD"} vs ${b.team_b || "TBD"}?`)) return;
    await api.admin.deleteBracket(b.id);
    await onChange();
  }

  async function saveEdit(b: EsportsBracket, values: Record<string, string>) {
    setSaving(true);
    try {
      const patch: Partial<EsportsBracket> = {};
      if (values.game && values.game !== b.game) patch.game = values.game;
      if (values.league !== b.league) patch.league = values.league;
      if (values.side !== b.side) patch.side = values.side;
      const rn = Number(values.round);
      if (!Number.isNaN(rn) && rn !== b.round) patch.round = rn;
      const sn = Number(values.slot);
      if (!Number.isNaN(sn) && sn !== b.slot) patch.slot = sn;
      if (values.team_a !== b.team_a) patch.team_a = values.team_a;
      if (values.team_b !== b.team_b) patch.team_b = values.team_b;
      const sa = Number(values.score_a);
      if (!Number.isNaN(sa) && sa !== b.score_a) patch.score_a = sa;
      const sb = Number(values.score_b);
      if (!Number.isNaN(sb) && sb !== b.score_b) patch.score_b = sb;
      if (Object.keys(patch).length) {
        await api.admin.updateBracket(b.id, patch);
        await onChange();
      }
      setEditing(null);
    } finally {
      setSaving(false);
    }
  }

  const inp = `${FIELD} px-2 py-2 text-sm font-bold`;

  /** Teams available to pick for a given game (and league for MLBB). */
  const teamOptions = (game: string, lg: string) =>
    (ov?.esports_teams ?? [])
      .filter((t) => t.game === game && (game !== "Mobile Legends: Bang Bang" || !lg || t.league === lg))
      .sort((a, b) => a.name.localeCompare(b.name));

  const formTeams = teamOptions(form.game, form.league);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 border-3 border-fg bg-base p-3 sm:grid-cols-6">
        <Field label="Game" icon={Gamepad2} className="col-span-2">
          <select
            value={form.game}
            onChange={(e) => setForm({ ...form, game: e.target.value, league: "" })}
            className={inp}
          >
            {ESPORTS_GAMES.map((g) => (
              <option key={g.name} value={g.name}>{g.short}</option>
            ))}
          </select>
        </Field>
        <Field label="League" icon={Layers} className="col-span-2">
          <select
            value={form.league}
            onChange={(e) => setForm({ ...form, league: e.target.value })}
            disabled={!isMlbb}
            className={`${inp} disabled:opacity-40`}
          >
            <option value="">{isMlbb ? "LEAGUE — (none)" : "LEAGUE — n/a"}</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </select>
        </Field>
        <Field label="Bracket" icon={Swords} className="col-span-2">
          <select
            value={form.side}
            onChange={(e) => setForm({ ...form, side: e.target.value })}
            disabled={!useSide}
            className={`${inp} disabled:opacity-40`}
          >
            <option value="upper">UPPER BRACKET</option>
            {isEfootball || (isMlbb && form.league !== "Female") ? <option value="playoffs">PLAYOFFS</option> : null}
            {!(isMlbb && form.league === "Female") ? <option value="lower">LOWER BRACKET</option> : null}
          </select>
        </Field>
        <Field label="Round" icon={Hash}>
          <input
            value={form.round}
            onChange={(e) => setForm({ ...form, round: e.target.value.replace(/\D+/g, "") })}
            inputMode="numeric"
            placeholder="ROUND"
            className={inp}
          />
        </Field>
        <Field label="Slot" icon={ListOrdered}>
          <input
            value={form.slot}
            onChange={(e) => setForm({ ...form, slot: e.target.value.replace(/\D+/g, "") })}
            inputMode="numeric"
            placeholder="SLOT"
            className={inp}
          />
        </Field>
        {/* Team A stacked over Team B, each paired with its own score. */}
        <div className="col-span-2 grid grid-cols-[1fr_4.5rem] items-end gap-3 sm:col-span-6">
          <Field label="Team A" icon={Users}>
            <select
              value={form.team_a}
              onChange={(e) => setForm({ ...form, team_a: e.target.value })}
              className={inp}
            >
              <option value="">TEAM A — (TBD)</option>
              {formTeams.map((t) => (
                <option key={t.id} value={t.name}>{t.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Score A" icon={Hash}>
            <input
              value={form.score_a}
              onChange={(e) => setForm({ ...form, score_a: e.target.value.replace(/\D+/g, "") })}
              inputMode="numeric"
              placeholder="0"
              className={inp}
            />
          </Field>
        </div>
        <div className="col-span-2 grid grid-cols-[1fr_4.5rem] items-end gap-3 sm:col-span-6">
          <Field label="Team B" icon={Users}>
            <select
              value={form.team_b}
              onChange={(e) => setForm({ ...form, team_b: e.target.value })}
              className={inp}
            >
              <option value="">TEAM B — (TBD)</option>
              {formTeams.map((t) => (
                <option key={t.id} value={t.name}>{t.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Score B" icon={Hash}>
            <input
              value={form.score_b}
              onChange={(e) => setForm({ ...form, score_b: e.target.value.replace(/\D+/g, "") })}
              inputMode="numeric"
              placeholder="0"
              className={inp}
            />
          </Field>
        </div>
        <button onClick={add} className="col-span-2 flex items-center justify-center gap-1.5 border-3 border-fg bg-acid px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] text-fg shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none sm:col-span-4">
          <Plus className="h-4 w-4" /> ADD MATCH
        </button>
      </div>

      {/* Game filter + remove-all, directly above the match list. */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {[{ name: "", short: "ALL" }, ...ESPORTS_GAMES].map((g) => (
            <button
              key={g.name || "all"}
              onClick={() => setFilterGame(g.name)}
              className={`border-3 px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] transition ${
                filterGame === g.name ? "border-fg bg-acid text-fg" : "border-fg/80 text-fg/60 hover:text-fg"
              }`}
            >
              {g.short}
            </button>
          ))}
        </div>
        <RemoveAllButton resource="brackets" label="bracket matches" count={bracketList.length} onDone={onChange} />
      </div>

      <div className="overflow-x-auto border-3 border-fg bg-base">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="border-b-3 border-fg bg-fg text-white">
              <th className="px-3 py-2 text-[10px] font-extrabold uppercase">Game</th>
              <th className="px-3 py-2 text-[10px] font-extrabold uppercase">League</th>
              <th className="px-3 py-2 text-[10px] font-extrabold uppercase">Side</th>
              <th className="px-2 py-2 text-center text-[10px] font-extrabold uppercase">Rd</th>
              <th className="px-2 py-2 text-center text-[10px] font-extrabold uppercase">Slot</th>
              <th className="px-3 py-2 text-[10px] font-extrabold uppercase">Match</th>
              <th className="px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {bracketList.map((b) => (
              <tr key={b.id} className="border-b-2 border-fg/20 last:border-b-0">
                <td className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-fg/50">{b.game || "—"}</td>
                <td className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-fg/50">{b.league || "—"}</td>
                <td className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-fg/50">{b.side || "upper"}</td>
                <td className="px-2 py-1.5 text-center text-sm font-bold tabular-nums text-fg/70">{b.round}</td>
                <td className="px-2 py-1.5 text-center text-sm font-bold tabular-nums text-fg/70">{b.slot}</td>
                <td className="px-3 py-1.5 text-sm font-extrabold uppercase text-fg">
                  {b.team_a || "TBD"} <span className="text-fg/40">{b.score_a}</span>
                  <span className="mx-1 text-fg/30">vs</span>
                  <span className="text-fg/40">{b.score_b}</span> {b.team_b || "TBD"}
                </td>
                <td className="px-2 py-1.5">
                  <div className="flex items-center justify-end gap-1">
                    <button onClick={() => setEditing(b)} className="border-2 border-fg/80 p-1 text-fg/70" aria-label="Edit match">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => remove(b)} className="border-2 border-danger/90 p-1 text-danger" aria-label="Delete match">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!bracketList.length && (
              <tr>
                <td colSpan={7} className="p-4">
                  <Empty text="NO BRACKET MATCHES" />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <AnimatePresence>
        {editing && (
          <EditModal
            key={editing.id}
            title={`${editing.team_a || "TBD"} vs ${editing.team_b || "TBD"}`}
            subtitle="Bracket match"
            saving={saving}
            onCancel={() => setEditing(null)}
            onSave={(v) => saveEdit(editing, v)}
            fields={[
              { key: "game", label: "Game", value: editing.game, original: editing.game, type: "select", options: ESPORTS_GAMES.map((g) => ({ value: g.name, label: g.short })) },
              {
                key: "league",
                label: "League",
                value: editing.league,
                original: editing.league,
                type: "select" as const,
                options: [
                  { value: "", label: "— (none)" },
                  { value: "Male", label: "Male" },
                  { value: "Female", label: "Female" },
                ],
              },
              {
                key: "side",
                label: "Bracket",
                value: editing.side || "upper",
                original: editing.side || "upper",
                type: "select" as const,
                options: [
                  { value: "playoffs", label: "Playoffs" },
                  { value: "upper", label: "Upper bracket" },
                  { value: "middle", label: "Middle bracket" },
                  { value: "lower", label: "Lower bracket" },
                ],
              },
              { key: "round", label: "Round", value: String(editing.round), original: String(editing.round), type: "number" },
              { key: "slot", label: "Slot", value: String(editing.slot), original: String(editing.slot), type: "number" },
              {
                key: "team_a",
                label: "Team A",
                value: editing.team_a,
                original: editing.team_a,
                type: "select" as const,
                options: [
                  { value: "", label: "— (TBD)" },
                  ...teamOptions(editing.game, editing.league).map((t) => ({ value: t.name, label: t.name })),
                ],
              },
              { key: "score_a", label: "Score A", value: String(editing.score_a), original: String(editing.score_a), type: "number" },
              {
                key: "team_b",
                label: "Team B",
                value: editing.team_b,
                original: editing.team_b,
                type: "select" as const,
                options: [
                  { value: "", label: "— (TBD)" },
                  ...teamOptions(editing.game, editing.league).map((t) => ({ value: t.name, label: t.name })),
                ],
              },
              { key: "score_b", label: "Score B", value: String(editing.score_b), original: String(editing.score_b), type: "number" },
            ]}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- credits (name · semester · job title) ---------- */
function CreditsAdmin({ ov, onChange }: { ov: AdminOverview | null; onChange: () => void }) {
  const [name, setName] = useState("");
  const [semester, setSemester] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [editing, setEditing] = useState<Credit | null>(null);
  const [saving, setSaving] = useState(false);

  async function add() {
    if (!name.trim()) return;
    await api.admin.createCredit({
      name: name.trim(),
      semester: semester.trim(),
      job_title: jobTitle.trim(),
      sort_order: (ov?.credits.length ?? 0),
    });
    setName("");
    setSemester("");
    setJobTitle("");
    await onChange();
  }

  async function remove(c: Credit) {
    if (!confirm(`DELETE credit ${c.name}?`)) return;
    await api.admin.deleteCredit(c.id);
    await onChange();
  }

  async function saveEdit(c: Credit, values: Record<string, string>) {
    setSaving(true);
    try {
      const patch: Partial<Credit> = {};
      if (values.name.trim() && values.name.trim() !== c.name) patch.name = values.name.trim();
      if (values.semester.trim() !== c.semester) patch.semester = values.semester.trim();
      if (values.job_title.trim() !== c.job_title) patch.job_title = values.job_title.trim();
      const n = Number(values.sort_order);
      if (!Number.isNaN(n) && n !== c.sort_order) patch.sort_order = n;
      if (Object.keys(patch).length) {
        await api.admin.updateCredit(c.id, patch);
        await onChange();
      }
      setEditing(null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <RemoveAllButton resource="credits" label="credit entries" count={ov?.credits.length ?? 0} onDone={onChange} />
      </div>

      <div className="grid gap-3 border-3 border-fg bg-base p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]">
        <Field label="Name" icon={User}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="FULL NAME" className={`${FIELD} px-3 py-2 text-sm font-bold uppercase`} />
        </Field>
        <Field label="Semester" icon={CalendarDays}>
          <input value={semester} onChange={(e) => setSemester(e.target.value)} placeholder="E.G. SEMESTER 5" className={`${FIELD} px-3 py-2 text-sm font-bold uppercase`} />
        </Field>
        <Field label="Job title" icon={Award}>
          <input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="E.G. EVENT LEAD" className={`${FIELD} px-3 py-2 text-sm font-bold uppercase`} />
        </Field>
        <div className="flex items-end">
          <button onClick={add} className="flex w-full items-center justify-center gap-1.5 border-3 border-fg bg-acid px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] text-fg shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none sm:col-span-2 lg:col-span-1">
            <Plus className="h-4 w-4" /> ADD
          </button>
        </div>
      </div>

      <div className="overflow-x-auto border-3 border-fg bg-base">
        <table className="w-full min-w-[560px] border-collapse text-left">
          <thead>
            <tr className="border-b-3 border-fg bg-fg text-white">
              <th className="px-3 py-2 text-[10px] font-extrabold uppercase">Name</th>
              <th className="px-3 py-2 text-[10px] font-extrabold uppercase">Semester</th>
              <th className="px-3 py-2 text-[10px] font-extrabold uppercase">Job title</th>
              <th className="px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {(ov?.credits ?? []).map((c) => (
              <tr key={c.id} className="border-b-2 border-fg/20 last:border-b-0">
                <td className="px-3 py-1.5 text-sm font-extrabold uppercase text-fg">{c.name}</td>
                <td className="px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-fg/60">{c.semester || "—"}</td>
                <td className="px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-fg/60">{c.job_title || "—"}</td>
                <td className="px-2 py-1.5">
                  <div className="flex items-center justify-end gap-1">
                    <button onClick={() => setEditing(c)} className="border-2 border-fg/80 p-1 text-fg/70" aria-label="Edit credit">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => remove(c)} className="border-2 border-danger/90 p-1 text-danger" aria-label="Delete credit">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!ov?.credits.length && (
              <tr>
                <td colSpan={4} className="p-4">
                  <Empty text="NO CREDIT ENTRIES" />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <AnimatePresence>
        {editing && (
          <EditModal
            key={editing.id}
            title={editing.name}
            subtitle="Credit"
            saving={saving}
            onCancel={() => setEditing(null)}
            onSave={(v) => saveEdit(editing, v)}
            fields={[
              { key: "name", label: "Name", value: editing.name, original: editing.name },
              { key: "semester", label: "Semester", value: editing.semester, original: editing.semester },
              { key: "job_title", label: "Job title", value: editing.job_title, original: editing.job_title },
              { key: "sort_order", label: "Sort order", value: String(editing.sort_order), original: String(editing.sort_order), type: "number" },
            ]}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- voters ---------- */
const PAGE_SIZE = 20;

/* Inline win-odds control on a voter row: a small input + save, shown as a
 * colored pill so the current chance is readable at a glance. */
function OddsControl({
  studentId,
  odds,
  onSaved,
}: {
  studentId: string;
  odds: number;
  onSaved: (odds: number) => void;
}) {
  const [val, setVal] = useState(String(odds));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setVal(String(odds));
  }, [odds]);

  async function save() {
    const n = Math.max(0, Math.min(100, Number(val) || 0));
    if (n === odds) return;
    setBusy(true);
    try {
      const r = await api.admin.setOdds(studentId, n);
      onSaved(r.odds);
      setVal(String(r.odds));
    } catch {
      setVal(String(odds));
    } finally {
      setBusy(false);
    }
  }

  const tone = odds <= 0 ? "text-fg/30" : odds >= 100 ? "text-accent" : "text-fg";

  return (
    <div className="flex shrink-0 items-center gap-1">
      <input
        value={val}
        onChange={(e) => setVal(e.target.value.replace(/\D+/g, "").slice(0, 3))}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        inputMode="numeric"
        title="Win chance (%)"
        className={`w-12 border-3 border-fg/70 bg-base px-1 py-1 text-center font-mono text-xs font-bold ${tone}`}
      />
      <span className="text-[10px] font-bold text-fg/30">%</span>
      {busy && <Loader2 className="h-3 w-3 animate-spin text-fg/40" />}
    </div>
  );
}

function Voters({ onLogout }: { onLogout: () => void }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<Voter[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Voter | null>(null);
  const [form, setForm] = useState({ student_id: "", name: "", nrc: "" });
  const [err, setErr] = useState<string | null>(null);

  // QR ticket modal (single voter) and the batch ticket studio.
  const [ticket, setTicket] = useState<TicketData | null>(null);
  const [studio, setStudio] = useState(false);

  // Batch credential controls (add / delete by generated range).
  const [batch, setBatch] = useState({
    prefix: "MKPT",
    from: "0",
    to: "200",
    idDigits: "4",
    nrcStart: "0",
    nrcDigits: "6",
  });
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchMsg, setBatchMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function runBatch(action: "add" | "delete") {
    const from = Number(batch.from);
    const to = Number(batch.to);
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < from) {
      setBatchMsg({ kind: "err", text: "Invalid range" });
      return;
    }
    const count = to - from + 1;
    if (action === "delete" && !confirm(`DELETE ${count} logins (${batch.prefix}${batch.from}..${batch.to}) + their votes?`)) {
      return;
    }
    setBatchBusy(true);
    setBatchMsg(null);
    try {
      const r = await api.admin.batchVoters({
        action,
        prefix: batch.prefix,
        from,
        to,
        id_digits: Number(batch.idDigits) || 4,
        nrc_start: Number(batch.nrcStart) || 0,
        nrc_digits: Number(batch.nrcDigits) || 6,
      });
      setBatchMsg({ kind: "ok", text: `${action.toUpperCase()}ED ${r.affected} LOGIN${r.affected === 1 ? "" : "S"}` });
      await search();
    } catch (e) {
      setBatchMsg({ kind: "err", text: (e as Error).message });
    } finally {
      setBatchBusy(false);
    }
  }

  const search = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.admin.searchVoters(q, PAGE_SIZE, page * PAGE_SIZE);
      setRows(res.items);
      setTotal(res.total);
    } catch (e) {
      if ((e as { status?: number }).status === 401) onLogout();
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
      <form onSubmit={add} className="grid gap-3 border-3 border-fg bg-base p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1.2fr_1.4fr_auto]">
        <Field label="Student ID" icon={IdCard}>
          <input value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })} placeholder="STUDENT ID" className={`${FIELD} px-3 py-2 text-sm font-bold uppercase`} />
        </Field>
        <Field label="Name" icon={User}>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="NAME" className={`${FIELD} px-3 py-2 text-sm font-bold uppercase`} />
        </Field>
        <Field label="NRC number" icon={Hash}>
          <input value={form.nrc} onChange={(e) => setForm({ ...form, nrc: (e.target.value.includes(")") ? e.target.value.slice(e.target.value.lastIndexOf(")") + 1) : e.target.value).replace(/\D+/g, "") })} inputMode="numeric" placeholder="NRC NUMBER" className={`${FIELD} px-3 py-2 font-mono text-sm`} />
        </Field>
        <div className="flex items-end">
          <button className="flex w-full items-center justify-center gap-1.5 border-3 border-fg bg-acid px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] text-fg sm:col-span-2 lg:col-span-1">
            <UserPlus className="h-4 w-4" /> ADD
          </button>
        </div>
        {err && <p className="col-span-full border-3 border-danger bg-danger/10 px-2 py-1 text-xs font-bold uppercase text-danger">{err}</p>}
      </form>

      <div>
        <span className="mb-1 flex items-center justify-between gap-2 text-[9px] font-bold uppercase tracking-[0.2em] text-fg/40">
          <span className="flex items-center gap-1.5"><Search className="h-3 w-3" strokeWidth={2.5} /> Search voters</span>
          <button
            onClick={() => setStudio(true)}
            className="flex items-center gap-1.5 border-3 border-fg bg-acid px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.15em] text-fg shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
          >
            <Ticket className="h-3.5 w-3.5" /> QR tickets
          </button>
        </span>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg/30" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="SEARCH ID / NAME / NRC"
            className={`${FIELD} py-2.5 pl-9 pr-3 text-sm font-bold uppercase`}
          />
        </div>
      </div>

      {/* Batch credential controls: create or wipe a generated id/nrc range. */}
      <div className="border-3 border-fg bg-base p-3">
        <div className="mb-2 flex items-center gap-2">
          <span className="bg-cyan px-2 py-0.5 text-[10px] font-extrabold text-fg">BATCH</span>
          <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-fg/40">generate login range</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
          <Field label="Prefix" icon={Type}>
            <input value={batch.prefix} onChange={(e) => setBatch({ ...batch, prefix: e.target.value.toUpperCase() })} className={`${FIELD} px-3 py-2 text-sm font-bold uppercase`} />
          </Field>
          <Field label="ID from" icon={Hash}>
            <input value={batch.from} onChange={(e) => setBatch({ ...batch, from: e.target.value.replace(/\D+/g, "") })} inputMode="numeric" className={`${FIELD} px-3 py-2 text-sm font-bold`} />
          </Field>
          <Field label="ID to" icon={Hash}>
            <input value={batch.to} onChange={(e) => setBatch({ ...batch, to: e.target.value.replace(/\D+/g, "") })} inputMode="numeric" className={`${FIELD} px-3 py-2 text-sm font-bold`} />
          </Field>
          <Field label="ID digits" icon={Hash}>
            <input value={batch.idDigits} onChange={(e) => setBatch({ ...batch, idDigits: e.target.value.replace(/\D+/g, "") })} inputMode="numeric" className={`${FIELD} px-3 py-2 text-sm font-bold`} />
          </Field>
          <Field label="NRC start" icon={Hash}>
            <input value={batch.nrcStart} onChange={(e) => setBatch({ ...batch, nrcStart: e.target.value.replace(/\D+/g, "") })} inputMode="numeric" className={`${FIELD} px-3 py-2 text-sm font-bold`} />
          </Field>
          <Field label="NRC digits" icon={Hash}>
            <input value={batch.nrcDigits} onChange={(e) => setBatch({ ...batch, nrcDigits: e.target.value.replace(/\D+/g, "") })} inputMode="numeric" className={`${FIELD} px-3 py-2 text-sm font-bold`} />
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            onClick={() => runBatch("add")}
            disabled={batchBusy}
            className="flex items-center gap-1.5 border-3 border-fg bg-acid px-4 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-40"
          >
            {batchBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} Add range
          </button>
          <button
            onClick={() => runBatch("delete")}
            disabled={batchBusy}
            className="flex items-center gap-1.5 border-3 border-danger px-4 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-danger hover:bg-danger/10 disabled:opacity-40"
          >
            {batchBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserMinus className="h-4 w-4" />} Delete range
          </button>
          {batchMsg && (
            <span className={`text-[10px] font-extrabold uppercase tracking-[0.15em] ${batchMsg.kind === "ok" ? "text-accent" : "text-danger"}`}>
              {batchMsg.text}
            </span>
          )}
        </div>
      </div>

      <div className="border-3 border-fg bg-base">
        {rows.map((v, i) => (
          <div key={v.student_id} className={`flex items-center justify-between gap-2 px-3 py-3 ${i ? "border-t-2 border-fg/30" : ""}`}>
            <button
              onClick={() => setSelected(v)}
              className="min-w-0 flex-1 text-left transition hover:opacity-70 active:opacity-50"
            >
              <p className="break-words text-sm font-bold uppercase">
                {v.name} <span className="text-accent">#{v.student_id}</span>
              </p>
              <p className="truncate font-mono text-[11px] text-fg/30">{v.nrc}</p>
              <p className="truncate font-mono text-[9px] text-accent/50" title={v.voter_hash}>
                {v.voter_hash}
              </p>
            </button>
            <ChevronRight className="h-4 w-4 shrink-0 text-fg/30" />
            <OddsControl
              studentId={v.student_id}
              odds={v.odds}
              onSaved={(o) => setRows((rs) => rs.map((r) => (r.student_id === v.student_id ? { ...r, odds: o } : r)))}
            />
            <button
              onClick={() => setTicket({ student_id: v.student_id, name: v.name, nrc: v.nrc })}
              className="shrink-0 border-3 border-fg/80 p-1.5 text-fg/70 active:bg-fg/5"
              aria-label="Show QR ticket"
            >
              <QrCode className="h-4 w-4" />
            </button>
            <button onClick={() => remove(v.student_id)} className="shrink-0 border-3 border-danger/90 p-1.5 text-danger active:bg-danger/10">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        {!rows.length && !loading && <Empty text="NO MATCHES" />}
        {loading && <Spinner />}
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-fg/40">
          {total} VOTER{total === 1 ? "" : "S"}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            className="flex items-center gap-1 border-3 border-fg/80 px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg/70 hover:border-fg disabled:opacity-30"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev
          </button>
          <span className="min-w-[70px] text-center text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg/60">
            {page + 1} / {pages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}
            disabled={page >= pages - 1}
            className="flex items-center gap-1 border-3 border-fg/80 px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg/70 hover:border-fg disabled:opacity-30"
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {selected && (
          <VoterVotesModal voter={selected} onClose={() => setSelected(null)} />
        )}
        {ticket && (
          <TicketModal ticket={ticket} onClose={() => setTicket(null)} />
        )}
        {studio && (
          <TicketStudio onClose={() => setStudio(false)} initialQuery={q} />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- lucky spin ---------- */

/** The SPIN tab opens the full-screen spin page (its own route). */
function SpinRedirect() {
  useEffect(() => {
    window.location.href = "/spin";
  }, []);
  return <Spinner />;
}

/* Single QR ticket in a modal, with a one-ticket PDF download. */
function TicketModal({ ticket, onClose }: { ticket: TicketData; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-base/80 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="w-full max-w-md"
        initial={{ scale: 0.94, y: 16, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.96, opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
      >
        <QRTicket ticket={ticket} />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button onClick={onClose} className="border-3 border-fg/80 bg-base py-2.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg/70 hover:border-fg">
            Close
          </button>
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await downloadTicketsPDF([ticket], `ticket-${ticket.student_id}.pdf`);
              } finally {
                setBusy(false);
              }
            }}
            className="flex items-center justify-center gap-1.5 border-3 border-fg bg-acid py-2.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg disabled:opacity-40"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} PDF
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* Batch QR studio: pick a range, preview the tickets, download an A4 PDF. */
function TicketStudio({ onClose, initialQuery }: { onClose: () => void; initialQuery: string }) {
  const [prefix, setPrefix] = useState("MKPT");
  const [from, setFrom] = useState("0");
  const [to, setTo] = useState("20");
  const [idDigits, setIdDigits] = useState("4");
  const [nrcStart, setNrcStart] = useState("0");
  const [nrcDigits, setNrcDigits] = useState("6");
  const [tickets, setTickets] = useState<TicketData[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Prefill the range inputs from the current search query when it looks like a prefix.
  useEffect(() => {
    const m = initialQuery.trim().toUpperCase().match(/^([A-Z]+)(\d+)?$/);
    if (m) {
      setPrefix(m[1]);
      if (m[2]) {
        setFrom(m[2]);
        setIdDigits(String(m[2].length));
      }
    }
  }, [initialQuery]);

  const pad = (n: number, w: number) => String(n).padStart(w, "0");

  async function load() {
    const f = Number(from);
    const t = Number(to);
    if (!Number.isInteger(f) || !Number.isInteger(t) || f < 0 || t < f) {
      setErr("Invalid range");
      return;
    }
    if (t - f + 1 > 500) {
      setErr("Range too large (max 500)");
      return;
    }
    setErr(null);
    setBusy(true);
    setTickets(null);
    try {
      const w = Number(idDigits) || 4;
      const nw = Number(nrcDigits) || 6;
      const ns = Number(nrcStart) || 0;
      // Generated tickets are derived from the range. Names default to the ID
      // (same as batch add); they can be edited later on the voter record.
      const list: TicketData[] = Array.from({ length: t - f + 1 }, (_, i) => {
        const id = prefix.toUpperCase() + pad(f + i, w);
        return { student_id: id, name: id, nrc: pad(ns + i, nw) };
      });
      setTickets(list);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-base/85 p-3 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="flex max-h-[92dvh] w-full max-w-3xl flex-col border-3 border-fg bg-base"
        initial={{ scale: 0.96, y: 16, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.97, opacity: 0 }}
        transition={{ type: "spring", stiffness: 360, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-3 border-fg p-3">
          <div className="flex items-center gap-2">
            <span className="bg-acid px-2 py-0.5 text-[10px] font-extrabold text-fg">QR</span>
            <span className="text-sm font-extrabold uppercase tracking-tight">Ticket studio</span>
          </div>
          <button onClick={onClose} aria-label="Close" className="border-2 border-fg/80 p-1 text-fg/60 hover:border-danger hover:text-danger">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto p-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
            <Field label="Prefix" icon={Type}>
              <input value={prefix} onChange={(e) => setPrefix(e.target.value.toUpperCase())} className={`${FIELD} px-3 py-2 text-sm font-bold uppercase`} />
            </Field>
            <Field label="From" icon={Hash}>
              <input value={from} onChange={(e) => setFrom(e.target.value.replace(/\D+/g, ""))} inputMode="numeric" className={`${FIELD} px-3 py-2 text-sm font-bold`} />
            </Field>
            <Field label="To" icon={Hash}>
              <input value={to} onChange={(e) => setTo(e.target.value.replace(/\D+/g, ""))} inputMode="numeric" className={`${FIELD} px-3 py-2 text-sm font-bold`} />
            </Field>
            <Field label="ID digits" icon={Hash}>
              <input value={idDigits} onChange={(e) => setIdDigits(e.target.value.replace(/\D+/g, ""))} inputMode="numeric" className={`${FIELD} px-3 py-2 text-sm font-bold`} />
            </Field>
            <Field label="NRC start" icon={Hash}>
              <input value={nrcStart} onChange={(e) => setNrcStart(e.target.value.replace(/\D+/g, ""))} inputMode="numeric" className={`${FIELD} px-3 py-2 text-sm font-bold`} />
            </Field>
            <Field label="NRC digits" icon={Hash}>
              <input value={nrcDigits} onChange={(e) => setNrcDigits(e.target.value.replace(/\D+/g, ""))} inputMode="numeric" className={`${FIELD} px-3 py-2 text-sm font-bold`} />
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={load}
              disabled={busy}
              className="flex items-center gap-1.5 border-3 border-fg bg-acid px-4 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-40"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />} Generate
            </button>
            <button
              onClick={async () => {
                if (!tickets?.length) return;
                setPdfBusy(true);
                try {
                  await downloadTicketsPDF(tickets, `qr-tickets-${prefix}${from}-${to}.pdf`);
                } finally {
                  setPdfBusy(false);
                }
              }}
              disabled={!tickets?.length || pdfBusy}
              className="flex items-center gap-1.5 border-3 border-fg bg-base px-4 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-40"
            >
              {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download A4 PDF
            </button>
            {tickets && <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-fg/40">{tickets.length} TICKETS</span>}
            {err && <span className="text-[10px] font-extrabold uppercase text-danger">{err}</span>}
          </div>

          {tickets && (
            <div className="grid gap-3 sm:grid-cols-2">
              {tickets.map((t) => (
                <QRTicket key={t.student_id} ticket={t} />
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-base/80 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="w-full max-w-md border-3 border-fg bg-base"
        initial={{ scale: 0.94, y: 16, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.96, opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 border-b-3 border-fg p-3">
          <div className="min-w-0">
            <p className="break-words text-sm font-extrabold uppercase">{voter.name}</p>
            <p className="truncate font-mono text-[10px] text-fg/40">
              #{voter.student_id} · {voter.nrc}
            </p>
            <button
              onClick={() => navigator.clipboard?.writeText(voter.voter_hash)}
              title={voter.voter_hash}
              className="mt-1 block w-full truncate text-left font-mono text-[9px] text-accent/60 hover:text-accent"
            >
              hash: {voter.voter_hash}
            </button>
          </div>
          <button onClick={onClose} aria-label="Close" className="shrink-0 border-2 border-fg/80 p-1 text-fg/60 hover:border-danger hover:text-danger">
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
                <div key={cat} className="flex items-center gap-2 border-2 border-fg/40 p-2">
                  <div className="h-12 w-9 shrink-0 overflow-hidden border-2 border-fg/50 bg-edge">
                    {v?.photo ? (
                      <img src={v.photo} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-fg/15">
                        <Crown category={cat} className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-fg/40">{categoryMeta[cat].label}</p>
                    <p className={`break-words text-xs font-extrabold uppercase ${v ? "text-fg" : "text-fg/25"}`}>
                      {v ? v.name : "— not voted —"}
                    </p>
                  </div>
                  {v ? <Check className="h-4 w-4 shrink-0 text-accent" strokeWidth={3} /> : <X className="h-4 w-4 shrink-0 text-fg/15" />}
                </div>
              );
            })}
        </div>

        <div className="border-t-3 border-fg px-3 py-2 text-[9px] font-bold uppercase tracking-[0.2em] text-fg/40">
          {votes ? `${votes.length} / ${cats.length} categories voted` : "loading…"}
        </div>
      </motion.div>
    </motion.div>
  );
}

function Spinner() {
  return (
    <div className="flex justify-center py-12">
      <Loader2 className="h-8 w-8 animate-spin" />
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="py-8 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-fg/30">{text}</p>;
}
