import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronRight,
  ListChecks,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Search,
  Trophy,
  X,
} from "lucide-react";
import {
  api,
  categoryMeta,
  ROLE_ORDER,
  session,
  type Category,
  type Choices,
  type PublicState,
} from "../lib/api";
import { Ticker } from "../components/ui";
import { Crown } from "../components/Crown";
import { ParallaxLayer } from "../components/Parallax";

type View = "vote" | "summary";

export default function VotePage() {
  const nav = useNavigate();
  const [state, setState] = useState<PublicState | null>(null);
  const [choices, setChoices] = useState<Choices>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);
  const [view, setView] = useState<View>("vote");
  const [filter, setFilter] = useState<Category | "ALL">("ALL");
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!session.voterToken()) {
      nav("/", { replace: true });
      return;
    }
    Promise.all([api.state(), api.me()])
      .then(([s, me]) => {
        setState(s);
        setChoices(me.choices);
      })
      .catch(() => {
        session.clearVoter();
        nav("/", { replace: true });
      });
  }, [nav]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const lookup = useMemo(() => {
    const m: Record<string, Item> = {};
    state?.candidates.forEach((c) => (m[c.id] = { id: c.id, name: c.name, photo: c.photo }));
    state?.performances.forEach((p) => (m[p.id] = { id: p.id, name: p.name, photo: p.photo }));
    return m;
  }, [state]);

  const votedCount = Object.keys(choices).length;

  async function cast(cat: Category, target: string) {
    const key = `${cat}:${target}`;
    if (busyKey || !state?.allow_vote_changes) return;
    setBusyKey(key);
    try {
      const res = await api.vote(cat, target);
      setChoices(res.choices);
      setToast({ kind: "ok", msg: res.changed ? "Vote recorded" : "Already selected" });
    } catch (e) {
      setToast({ kind: "err", msg: (e as Error).message });
      throw e;
    } finally {
      setBusyKey(null);
    }
  }

  function logout() {
    session.clearVoter();
    nav("/");
  }

  if (!state) {
    return (
      <div className="flex h-[100dvh] items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-acid" />
      </div>
    );
  }

  const open = state.allow_vote_changes;

  const sections: { cat: Category; title: string; items: Item[] }[] = [];
  for (const cat of ROLE_ORDER) {
    if (filter !== "ALL" && filter !== cat) continue;
    const list = state.candidates
      .filter((c) => c.category === cat && c.active && (!query || c.name.toLowerCase().includes(query.toLowerCase())))
      .map((c) => ({ id: c.id, name: c.name, photo: c.photo }));
    if (list.length) sections.push({ cat, title: categoryMeta[cat].label, items: list });
  }
  if (filter === "ALL" || filter === "PERFORMANCE") {
    const list = state.performances
      .filter((p) => p.active && (!query || p.name.toLowerCase().includes(query.toLowerCase())))
      .map((p) => ({ id: p.id, name: p.name, photo: p.photo }));
    if (list.length) sections.push({ cat: "PERFORMANCE", title: "Performance", items: list });
  }

  return (
    <div className="min-h-[100dvh]">
      <Ticker text={open ? "VOTING OPEN · TAP A CARD TO CAST" : "VOTING CLOSED · BALLOT LOCKED"} />

      <div className="mx-auto max-w-5xl px-4 py-5 sm:px-5 sm:py-8">
        <header className="mb-5 flex items-center justify-between gap-3 border-3 border-white/80 bg-black p-3">
          <div className="min-w-0">
            <h1 className="text-lg font-extrabold uppercase tracking-tight sm:text-2xl">Ballot</h1>
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">
              {open ? (
                <span className="text-acid">● {votedCount} cast</span>
              ) : (
                <>
                  <Lock className="h-3 w-3" /> closed · {votedCount} cast
                </>
              )}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => setView(view === "vote" ? "summary" : "vote")}
              className="flex items-center gap-1.5 border-3 border-white/80 px-2.5 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-white/70 transition hover:border-acid hover:text-acid active:bg-white/5"
            >
              {view === "vote" ? <ListChecks className="h-4 w-4" /> : <Trophy className="h-4 w-4" />}
              <span className="hidden sm:inline">{view === "vote" ? "Summary" : "Vote"}</span>
            </button>
            <button
              onClick={logout}
              className="flex items-center gap-1.5 border-3 border-white/80 px-2.5 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-white/60 transition hover:border-danger hover:text-danger active:bg-white/5"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <AnimatePresence mode="wait">
          {view === "summary" ? (
            <Summary key="summary" choices={choices} lookup={lookup} open={open} onEdit={() => setView("vote")} />
          ) : (
            <motion.div
              key="vote"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
            >
              {!open && (
                <div className="mb-4 flex items-center gap-2 border-3 border-danger bg-danger/10 px-3 py-2 text-xs font-bold uppercase tracking-wider text-danger">
                  <Lock className="h-4 w-4 shrink-0" /> Voting is closed by the admin. Selections can't be changed.
                </div>
              )}

              {/* Filters */}
              <div className="mb-4 space-y-2">
                <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <FilterChip active={filter === "ALL"} onClick={() => setFilter("ALL")}>
                    All
                  </FilterChip>
                  {ROLE_ORDER.map((c) => (
                    <FilterChip key={c} active={filter === c} onClick={() => setFilter(c)}>
                      {categoryMeta[c].label}
                    </FilterChip>
                  ))}
                  <FilterChip active={filter === "PERFORMANCE"} onClick={() => setFilter("PERFORMANCE")}>
                    Performances
                  </FilterChip>
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search candidates…"
                    className="w-full border-3 border-white/40 bg-black py-2.5 pl-9 pr-9 text-sm font-bold uppercase outline-none placeholder:normal-case placeholder:text-white/20 focus:border-acid"
                  />
                  {query && (
                    <button
                      onClick={() => setQuery("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-white/40 hover:text-white"
                      aria-label="Clear search"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-6">
                {sections.map((s) => (
                  <Section
                    key={s.cat}
                    title={s.title}
                    items={s.items}
                    selected={choices[s.cat]}
                    locked={!open}
                    busyKey={busyKey}
                    cat={s.cat}
                    onPick={(id) => cast(s.cat, id)}
                  />
                ))}
                {!sections.length && (
                  <p className="py-12 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-white/30">
                    No candidates match
                  </p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Closable toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            className={`fixed inset-x-4 bottom-[calc(1.5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-sm items-center gap-3 border-3 px-4 py-3 text-xs font-extrabold uppercase tracking-[0.12em] shadow-hard sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 ${
              toast.kind === "ok" ? "border-black bg-acid text-black" : "border-danger bg-black text-danger shadow-hard-white"
            }`}
          >
            <span className="flex-1">{toast.msg}</span>
            <button
              onClick={() => setToast(null)}
              aria-label="Dismiss"
              className={`shrink-0 border-2 p-0.5 ${toast.kind === "ok" ? "border-black/60" : "border-danger/60"}`}
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 border-3 px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] transition ${
        active ? "border-black bg-acid text-black" : "border-white/40 text-white/60 hover:border-white active:bg-white/5"
      }`}
    >
      {children}
    </button>
  );
}

type Item = { id: string; name: string; photo: string };

function Section({
  title,
  items,
  selected,
  locked,
  busyKey,
  cat,
  onPick,
}: {
  title: string;
  items: Item[];
  selected?: string;
  locked: boolean;
  busyKey: string | null;
  cat: Category;
  onPick: (id: string) => Promise<void>;
}) {
  const [confirming, setConfirming] = useState<Item | null>(null);
  const [editing, setEditing] = useState(false);
  const chosen = selected ? items.find((i) => i.id === selected) : undefined;
  // Collapsed "chosen" state shows only when a vote exists and user isn't editing.
  const collapsed = !!chosen && !editing;

  return (
    <section className="relative">
      {/* Title — fast pop-in; no layout animation so it never clips or jumps out of view */}
      <div className="mb-3 flex min-h-[28px] items-center gap-2">
        <motion.span
          initial={{ opacity: 0, scale: 0.6, rotate: -12 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 22 }}
          className="text-acid"
        >
          <Crown category={cat} className={cat === "KING" || cat === "QUEEN" ? "h-8 w-8" : "h-6 w-6"} />
        </motion.span>
        <motion.h2
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: "spring", stiffness: 600, damping: 34, mass: 0.3 }}
          className="shrink-0 text-sm font-extrabold uppercase leading-none tracking-[0.22em] text-white"
        >
          {title}
        </motion.h2>
        {chosen && (
          <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[10px] font-bold uppercase leading-none tracking-wider text-acid">
            <Check className="h-3 w-3" /> Voted
          </span>
        )}
        <span className="h-[3px] min-w-0 flex-1 bg-white/20" />
        {/* The one and only Edit control for this section */}
        {chosen && !locked && (
          <button
            onClick={() => setEditing((e) => !e)}
            className={`flex shrink-0 items-center gap-1 border-3 px-2 py-1 text-[9px] font-extrabold uppercase tracking-[0.15em] transition active:bg-white/5 ${
              editing ? "border-danger text-danger hover:bg-danger/10" : "border-white/40 text-white/70 hover:border-acid hover:text-acid"
            }`}
          >
            {editing ? <X className="h-3 w-3" /> : <Pencil className="h-3 w-3" />}
            {editing ? "Cancel" : "Edit"}
          </button>
        )}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {collapsed ? (
          <ParallaxLayer key="chosen" strength={18}>
            <ChosenPanel item={chosen!} cat={cat} />
          </ParallaxLayer>
        ) : (
          <ParallaxLayer key="strip" strength={18}>
            <CandidateStrip
              items={items}
              cat={cat}
              selected={selected}
              locked={locked}
              busyKey={busyKey}
              onPick={(it) => setConfirming(it)}
            />
          </ParallaxLayer>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirming && (
          <ConfirmModal
            item={confirming}
            title={title}
            busy={busyKey === `${cat}:${confirming.id}`}
            onCancel={() => setConfirming(null)}
            onConfirm={async () => {
              try {
                await onPick(confirming.id);
                setConfirming(null);
                setEditing(false);
              } catch {
                /* toast handled by parent */
              }
            }}
          />
        )}
      </AnimatePresence>
    </section>
  );
}

/* Horizontal strip of candidate photo tiles. */
function CandidateStrip({
  items,
  cat,
  selected,
  locked,
  busyKey,
  onPick,
}: {
  items: Item[];
  cat: Category;
  selected?: string;
  locked: boolean;
  busyKey: string | null;
  onPick: (it: Item) => void;
}) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((it) => {
          const isSel = selected === it.id;
          const busy = busyKey === `${cat}:${it.id}`;
          return (
            <motion.button
              key={it.id}
              onClick={() => onPick(it)}
              disabled={locked}
              whileTap={{ scale: locked ? 1 : 0.96 }}
              className={`group relative w-36 shrink-0 snap-start overflow-hidden border-3 text-left transition sm:w-44 ${
                isSel ? "border-acid shadow-hard" : "border-white/40 hover:border-white"
              } ${locked ? "opacity-50" : ""}`}
            >
              <div className="relative aspect-[3/4] w-full bg-edge">
                {it.photo ? (
                  <img src={it.photo} alt={it.name} className="h-full w-full object-cover" loading="lazy" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-white/20">
                    <Trophy className="h-10 w-10" />
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2 pt-6">
                  <p className="truncate text-xs font-extrabold uppercase tracking-wide text-white">{it.name}</p>
                </div>
                {busy && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                    <Loader2 className="h-7 w-7 animate-spin text-acid" />
                  </div>
                )}
              </div>
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}

/* Confirmation overlay with the large photo of the tapped candidate. */
function ConfirmModal({
  item,
  title,
  busy,
  onCancel,
  onConfirm,
}: {
  item: Item;
  title: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onCancel}
    >
      <motion.div
        className="w-full max-w-sm border-3 border-white/80 bg-black"
        initial={{ scale: 0.9, y: 20, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-3 border-white/80 p-3">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.25em] text-white/50">Confirm {title}</span>
          <button onClick={onCancel} aria-label="Close" className="border-2 border-white/40 p-1 text-white/60 hover:border-danger hover:text-danger">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="aspect-[3/4] w-full bg-edge">
          {item.photo ? (
            <img src={item.photo} alt={item.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-white/20">
              <Trophy className="h-16 w-16" />
            </div>
          )}
        </div>
        <div className="p-4">
          <p className="mb-4 truncate text-xl font-extrabold uppercase tracking-tight text-white">{item.name}</p>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={onCancel} disabled={busy} className="border-3 border-white/40 py-3 text-xs font-extrabold uppercase tracking-[0.15em] text-white/70 hover:border-white active:bg-white/5">
              Cancel
            </button>
            <button
              onClick={onConfirm}
              disabled={busy}
              className="flex items-center justify-center gap-2 border-3 border-black bg-acid py-3 text-xs font-extrabold uppercase tracking-[0.15em] text-black shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Confirm
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* Collapsed chosen state: photo left, animated marquee name lines right. */
function ChosenPanel({ item, cat }: { item: Item; cat: Category }) {
  return (
    <motion.div
      key="chosen"
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ type: "spring", stiffness: 320, damping: 30 }}
      className="relative grid grid-cols-[38%_1fr] gap-0 overflow-hidden border-3 border-acid bg-black"
    >
      {/* Photo left */}
      <div className="relative aspect-[3/4] bg-edge">
        {item.photo ? (
          <img src={item.photo} alt={item.name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-white/20">
            <Trophy className="h-12 w-12" />
          </div>
        )}
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 400, damping: 18, delay: 0.1 }}
          className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center border-2 border-black bg-acid"
        >
          <Check className="h-5 w-5 text-black" strokeWidth={3} />
        </motion.span>
      </div>

      {/* Marquee name lines right */}
      <div className="relative flex min-w-0 flex-col justify-center gap-2 overflow-hidden p-3">
        <MarqueeLine text={item.name} cat={cat} tone="muted" speed={18} />
        <MarqueeLine text={item.name} cat={cat} tone="bright" speed={12} />
        <MarqueeLine text={item.name} cat={cat} tone="muted" speed={22} />
      </div>
    </motion.div>
  );
}

/* Infinite horizontal marquee for one name line (CSS animation -> runs on every mount). */
function MarqueeLine({ text, cat, tone, speed }: { text: string; cat: Category; tone: "muted" | "bright"; speed: number }) {
  const cls = tone === "bright" ? "text-white text-2xl sm:text-3xl" : "text-white/25 text-xl sm:text-2xl";
  const group = (
    <span className={`flex shrink-0 items-center gap-3 px-3 ${cls}`}>
      <span className="font-extrabold uppercase tracking-tight">{text}</span>
      <Crown
        category={cat}
        className={`shrink-0 ${tone === "bright" ? "text-acid" : "text-white/25"} ${
          cat === "KING" || cat === "QUEEN" ? (tone === "bright" ? "h-8 w-8" : "h-7 w-7") : tone === "bright" ? "h-6 w-6" : "h-5 w-5"
        }`}
      />
    </span>
  );
  return (
    <div className="relative overflow-hidden">
      <div
        className="marquee-track flex w-max whitespace-nowrap"
        style={{ animationDuration: `${speed}s` }}
      >
        {group}
        {group}
      </div>
    </div>
  );
}

function Summary({
  choices,
  lookup,
  open,
  onEdit,
}: {
  choices: Choices;
  lookup: Record<string, Item>;
  open: boolean;
  onEdit: () => void;
}) {
  const rows = [...ROLE_ORDER, "PERFORMANCE" as Category].map((cat) => ({
    cat,
    label: categoryMeta[cat].label,
    picked: choices[cat] ? lookup[choices[cat]] : null,
  }));
  const done = rows.filter((r) => r.picked).length;

  return (
    <motion.div
      key="summary"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.15 }}
    >
      <div className="mb-4 flex items-center justify-between border-3 border-white/80 bg-black p-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/40">Your summary</p>
          <p className="text-2xl font-extrabold">
            {done}
            <span className="text-white/30">/{rows.length}</span>{" "}
            <span className="text-xs font-bold text-white/40">CATEGORIES</span>
          </p>
        </div>
        {open && (
          <button
            onClick={onEdit}
            className="flex items-center gap-1.5 border-3 border-black bg-acid px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-black shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
          >
            <Pencil className="h-4 w-4" /> Edit
          </button>
        )}
      </div>

      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.cat} className="flex items-center gap-3 border-3 border-white/20 bg-black p-2">
            <div className="h-16 w-12 shrink-0 overflow-hidden border-2 border-white/20 bg-edge">
              {r.picked?.photo ? (
                <img src={r.picked.photo} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-white/15">
                  <Trophy className="h-5 w-5" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">{r.label}</p>
              <p className={`truncate text-sm font-extrabold uppercase ${r.picked ? "text-white" : "text-white/30"}`}>
                {r.picked ? r.picked.name : "— not voted —"}
              </p>
            </div>
            {r.picked ? <Check className="h-5 w-5 shrink-0 text-acid" strokeWidth={3} /> : <ChevronRight className="h-5 w-5 shrink-0 text-white/20" />}
          </div>
        ))}
      </div>
    </motion.div>
  );
}
