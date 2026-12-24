import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronRight,
  Home,
  KeyRound,
  ListChecks,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Search,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import {
  api,
  categoryMeta,
  session,
  type Category,
  type Choices,
  type PublicState,
} from "../lib/api";
import { Ticker } from "../components/ui";
import { Crown } from "../components/Crown";
import { ParallaxLayer, ContainerParallax, ScrollContainerContext } from "../components/Parallax";

type View = "vote" | "summary";

/** Category sets for the split ballots. */
export const SELECTION_CATS: Category[] = ["KING", "QUEEN", "PRINCE", "PRINCESS"];
export const SINGER_CATS: Category[] = ["SINGER"];

export interface BallotProps {
  /** Page heading (e.g. "Selections"). */
  heading: string;
  /** Ticker line shown at the very top. */
  ticker?: string;
  /** Role-style categories to show (tagged to candidates). */
  cats: Category[];
  /** Include the PERFORMANCE (shows) section. */
  performances?: boolean;
}

export default function Ballot({ heading, ticker, cats, performances = false }: BallotProps) {
  const nav = useNavigate();
  const location = useLocation();
  const [state, setState] = useState<PublicState | null>(null);
  const [choices, setChoices] = useState<Choices>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);
  const [view, setView] = useState<View>("vote");
  const [filter, setFilter] = useState<Category | "ALL">("ALL");
  const [query, setQuery] = useState("");
  const [authed, setAuthed] = useState(!!session.voterToken());
  const scrollRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const hasToken = !!session.voterToken();
    setAuthed(hasToken);
    const load = hasToken ? Promise.all([api.state(), api.me()]).then(([s, me]) => ({ s, choices: me.choices })) : api.state().then((s) => ({ s, choices: {} as Choices }));
    load
      .then(({ s, choices }) => {
        setState(s);
        setChoices(choices);
      })
      .catch(() => {
        session.clearVoter();
        setAuthed(false);
        api.state().then(setState).catch(() => {});
      });
  }, [nav]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const lookup = useMemo(() => {
    const m: Record<string, Item> = {};
    state?.candidates.forEach((c) => (m[c.id] = { id: c.id, name: c.name, photo: c.photo, number: c.category === "SINGER" ? undefined : c.sort_order, song: c.song }));
    state?.performances.forEach((p) => (m[p.id] = { id: p.id, name: p.name, photo: p.photo }));
    return m;
  }, [state]);

  const votedCount = Object.keys(choices).length;

  async function cast(cat: Category, target: string) {
    // Voting requires a student session; the ballot itself is public to view.
    if (!authed) {
      nav("/login", { state: { from: location.pathname } });
      return;
    }
    const key = `${cat}:${target}`;
    if (busyKey) return;
    if (!state?.allow_vote_changes) {
      const err = new Error("Voting is closed by the admin");
      setToast({ kind: "err", msg: err.message });
      throw err;
    }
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
    setAuthed(false);
    setChoices({});
    setView("vote");
    nav("/");
  }

  if (!state) {
    return (
      <div className="flex h-[100dvh] items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin" />
      </div>
    );
  }

  const open = state.allow_vote_changes;

  const sections: { cat: Category; title: string; items: Item[] }[] = [];
  for (const cat of cats) {
    if (filter !== "ALL" && filter !== cat) continue;
    const list = state.candidates
      .filter((c) => c.category === cat && c.active && (!query || c.name.toLowerCase().includes(query.toLowerCase()) || (c.song ?? "").toLowerCase().includes(query.toLowerCase())))
      .map((c) => ({ id: c.id, name: c.name, photo: c.photo, number: c.category === "SINGER" ? undefined : c.sort_order, song: c.song }));
    if (list.length) sections.push({ cat, title: categoryMeta[cat].label, items: list });
  }
  if (performances && (filter === "ALL" || filter === "PERFORMANCE")) {
    const list = state.performances
      .filter((p) => p.active && (!query || p.name.toLowerCase().includes(query.toLowerCase())))
      .map((p) => ({ id: p.id, name: p.name, photo: p.photo }));
    if (list.length) sections.push({ cat: "PERFORMANCE", title: "Performance", items: list });
  }

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden">
      <Ticker
        text={
          ticker ??
          (open
            ? "UCSM FRESHER WELCOME 2026-2027 · VOTING OPEN · TAP A CARD TO CAST"
            : "UCSM FRESHER WELCOME 2026-2027 · VOTING CLOSED · BALLOT LOCKED")
        }
      />
      {/* Pinned top: ballot banner. Never scrolls. */}
      <div className="z-30 shrink-0">
        <div className="mx-auto max-w-5xl px-4 pt-4 sm:px-5 sm:pt-5">
          <header className="flex items-center justify-between gap-3 border-3 border-fg bg-fg p-3 text-white">
          <div className="flex min-w-0 items-center gap-3">
            <img src="/logo.png" alt="University logo" className="h-10 w-10 shrink-0 object-contain sm:h-12 sm:w-12" />
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold uppercase tracking-tight text-white sm:text-2xl">{heading}</h1>
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-white/70">
                {!authed ? (
                  <span className="text-white">VIEW ONLY · SIGN IN TO VOTE</span>
                ) : open ? (
                  <span className="text-white">● {votedCount} cast</span>
                ) : (
                  <>
                    <Lock className="h-3 w-3" /> closed · {votedCount} cast
                  </>
                )}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => nav("/")}
              className="flex items-center gap-1.5 border-3 border-white px-2.5 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-white transition hover:bg-white/20 active:bg-white/10"
              aria-label="Home"
            >
              <Home className="h-4 w-4" />
              <span className="hidden sm:inline">Home</span>
            </button>
            {authed && (
              <button
                onClick={() => setView(view === "vote" ? "summary" : "vote")}
                className="flex items-center gap-1.5 border-3 border-white px-2.5 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-white transition hover:bg-white/20 active:bg-white/10"
              >
                {view === "vote" ? <ListChecks className="h-4 w-4" /> : <Trophy className="h-4 w-4" />}
                <span className="hidden sm:inline">{view === "vote" ? "Summary" : "Vote"}</span>
              </button>
            )}
            {authed ? (
              <button
                onClick={logout}
                className="flex items-center gap-1.5 border-3 border-white px-2.5 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-white transition hover:bg-white/20 active:bg-white/10"
                aria-label="Log out"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Log out</span>
              </button>
            ) : (
              <button
                onClick={() => nav("/login", { state: { from: location.pathname } })}
                className="flex items-center gap-1.5 border-3 border-white bg-acid px-2.5 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg transition hover:bg-acid/80"
              >
                <KeyRound className="h-4 w-4" /> <span>Sign in</span>
              </button>
            )}
          </div>
        </header>
        </div>
      </div>

      {/* Pinned filters + search (vote view only) */}
      {view === "vote" && (
        <div className="z-30 shrink-0">
          <div className="mx-auto max-w-5xl space-y-2 px-4 pt-3 sm:px-5 sm:pt-4">
            <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <FilterChip active={filter === "ALL"} onClick={() => setFilter("ALL")}>
                All
              </FilterChip>
              {cats.map((c) => (
                <FilterChip key={c} active={filter === c} onClick={() => setFilter(c)}>
                  {categoryMeta[c].label}
                </FilterChip>
              ))}
              {performances && (
                <FilterChip active={filter === "PERFORMANCE"} onClick={() => setFilter("PERFORMANCE")}>
                  Performances
                </FilterChip>
              )}
            </div>
            <div ref={searchRef} className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search candidates…"
                className="w-full border-3 border-fg/80 bg-input py-2.5 pl-9 pr-9 text-sm font-bold uppercase text-fg outline-none placeholder:normal-case placeholder:text-fg/20 focus:border-acid"
              />
              {query && (
                <button
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-fg/40 hover:text-fg"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <div
        ref={scrollRef}
        className="mx-auto w-full max-w-5xl flex-1 overflow-y-auto px-4 pb-5 pt-4 [mask-image:linear-gradient(to_bottom,transparent_0,black_28px)] sm:px-5 sm:pb-8"
      >
        <ScrollContainerContext.Provider value={scrollRef}>
        <AnimatePresence mode="wait">
          {view === "summary" ? (
            <Summary key="summary" choices={choices} lookup={lookup} open={open} cats={performances ? [...cats, "PERFORMANCE" as Category] : cats} onEdit={() => setView("vote")} />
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

              <div className="space-y-6">
                {sections.map((s, idx) => (
                  <ContainerParallax key={s.cat} strength={idx % 2 === 0 ? 60 : 40}>
                    <Section
                      title={s.title}
                      items={s.items}
                      selected={choices[s.cat]}
                      locked={!open}
                      busyKey={busyKey}
                      cat={s.cat}
                      layout={filter === "ALL" ? "row" : filter === "PERFORMANCE" ? "landscape" : "grid"}
                      onPick={(id) => cast(s.cat, id)}
                    />
                  </ContainerParallax>
                ))}
                {!sections.length && (
                  <p className="py-12 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-fg/30">
                    No candidates match
                  </p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        </ScrollContainerContext.Provider>
      </div>

      {/* Closable toast. Errors (e.g. voting closed) are a centered overlay at
          the highest z-index so they are visible above any open candidate modal. */}
      <AnimatePresence>
        {toast?.kind === "err" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-[999] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="pointer-events-auto flex w-full max-w-sm flex-col items-center gap-3 border-3 border-fg bg-base px-6 py-7 text-center shadow-hard"
            >
              <Lock className="h-8 w-8 text-danger" strokeWidth={2.5} />
              <p className="text-base font-extrabold uppercase leading-snug tracking-[0.12em] text-danger">{toast.msg}</p>
              <button
                onClick={() => setToast(null)}
                className="mt-1 border-3 border-fg bg-acid px-4 py-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-fg"
              >
                OK
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && toast.kind === "ok" && (
          <motion.div
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            className="fixed inset-x-4 bottom-[calc(1.5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-sm items-center gap-3 border-3 border-fg bg-acid px-4 py-3 text-xs font-extrabold uppercase tracking-[0.12em] text-fg shadow-hard-white sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2"
          >
            <span className="flex-1">{toast.msg}</span>
            <button
              onClick={() => setToast(null)}
              aria-label="Dismiss"
              className="shrink-0 border-2 border-fg/90 p-0.5"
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
        active ? "border-fg bg-fg text-white" : "border-fg/80 text-fg/60 hover:border-fg active:bg-fg/5"
      }`}
    >
      {children}
    </button>
  );
}

type Item = { id: string; name: string; photo: string; number?: number; song?: string };

function Section({
  title,
  items,
  selected,
  locked,
  busyKey,
  cat,
  layout,
  onPick,
}: {
  title: string;
  items: Item[];
  selected?: string;
  locked: boolean;
  busyKey: string | null;
  cat: Category;
  layout: "row" | "column" | "grid" | "landscape";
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
          className="text-fg"
        >
          {cat === "PERFORMANCE" ? (
            <Sparkles className="h-6 w-6" strokeWidth={2} />
          ) : (
            <Crown category={cat} className={cat === "KING" || cat === "QUEEN" ? "h-8 w-8" : "h-8 w-8"} />
          )}
        </motion.span>
        <motion.h2
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: "spring", stiffness: 600, damping: 34, mass: 0.3 }}
          className="shrink-0 text-sm font-extrabold uppercase leading-none tracking-[0.22em] text-fg"
        >
          {title}
        </motion.h2>
        {chosen && (
          <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[10px] font-bold uppercase leading-none tracking-wider text-fg">
            <Check className="h-3 w-3" /> Voted
          </span>
        )}
        <span className="h-[3px] min-w-0 flex-1 bg-fg/20" />
        {/* The one and only Edit control for this section */}
        {chosen && !locked && (
          <button
            onClick={() => setEditing((e) => !e)}
            className={`flex shrink-0 items-center gap-1 border-3 px-2 py-1 text-[9px] font-extrabold uppercase tracking-[0.15em] transition active:bg-fg/5 ${
              editing
                ? "border-danger text-danger hover:bg-danger/10"
                : "border-fg/80 text-fg/70 [@media(hover:hover)]:hover:border-acid [@media(hover:hover)]:hover:text-accent"
            }`}
          >
            {editing ? <X className="h-3 w-3" /> : <Pencil className="h-3 w-3" />}
            {editing ? "Cancel" : "Edit"}
          </button>
        )}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {collapsed ? (
          <ParallaxLayer key="chosen" strength={36}>
            <ChosenPanel item={chosen!} cat={cat} />
          </ParallaxLayer>
        ) : (
          <ParallaxLayer key="strip" strength={36}>
            <CandidateStrip
              items={items}
              cat={cat}
              layout={layout}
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
  layout,
  selected,
  locked,
  busyKey,
  onPick,
}: {
  items: Item[];
  cat: Category;
  layout: "row" | "column" | "grid" | "landscape";
  selected?: string;
  locked: boolean;
  busyKey: string | null;
  onPick: (it: Item) => void;
}) {
  const row = layout === "row";
  const grid = layout === "grid";
  const landscape = layout === "landscape";
  // Singers and performances don't carry an entry number; singers show a song
  // title instead.
  const hideNumber = cat === "SINGER" || cat === "PERFORMANCE";
  const showSong = cat === "SINGER";
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
      <div
        className={
          row
            ? "flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            : landscape
              ? "flex flex-col gap-3"
              : grid
                ? "grid grid-cols-2 gap-3 sm:grid-cols-3"
                : "flex flex-col items-center gap-3"
        }
      >
        {items.map((it) => {
          const isSel = selected === it.id;
          const busy = busyKey === `${cat}:${it.id}`;
          const cardCls = `group relative overflow-hidden bg-base text-left transition ${
            isSel ? "border-4 border-fg shadow-hard-white" : "border-3 border-fg hover:border-fg"
          } ${locked ? "opacity-50" : ""}`;
          // Row/grid/landscape cards overlay the text on the photo; the plain
          // column layout shows a caption block below.
          const overlay = row || grid || landscape;
          return (
            <motion.button
              key={it.id}
              onClick={() => onPick(it)}
              disabled={locked}
              whileTap={{ scale: locked ? 1 : 0.96 }}
              className={`${cardCls} ${
                row ? "w-36 shrink-0 snap-start sm:w-44" : grid || landscape ? "w-full" : "flex w-full max-w-sm flex-col"
              }`}
            >
              <div className={`relative bg-edge w-full ${landscape ? "aspect-[16/9]" : "aspect-[3/4]"}`}>
                {it.photo ? (
                  <img src={it.photo} alt={it.name} className="h-full w-full object-cover" loading="lazy" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-fg/20">
                    <Trophy className="h-10 w-10" />
                  </div>
                )}
                {!hideNumber && overlay && it.number != null ? (
                  <span className="absolute left-1.5 top-1.5 bg-white px-1.5 py-0.5 text-[11px] font-extrabold leading-none tracking-wide text-fg">
                    #{String(it.number).padStart(2, "0")}
                  </span>
                ) : null}
                {busy && (
                  <div className="absolute inset-0 flex items-center justify-center bg-base/60">
                    <Loader2 className="h-7 w-7 animate-spin" />
                  </div>
                )}
                {overlay && (
                  <div className="absolute inset-x-0 bottom-0 overflow-hidden">
                    <div className="absolute -inset-x-4 -top-10 bottom-0 bg-gradient-to-t from-fg via-fg/85 to-transparent backdrop-blur-md [mask-image:linear-gradient(to_top,black_45%,transparent_100%)]" />
                    <div className="relative p-2">
                      <p className="break-words text-xs font-extrabold uppercase tracking-wide text-white">{it.name}</p>
                      {showSong && it.song ? (
                        <p className="break-words text-[10px] font-bold uppercase tracking-wide text-white/70">{it.song}</p>
                      ) : null}
                    </div>
                  </div>
                )}
              </div>
              {!overlay && (
                <div className="p-3">
                  {!hideNumber && it.number != null ? (
                    <p className="text-lg font-normal uppercase leading-none tracking-[0.15em] text-fg">
                      #{String(it.number).padStart(2, "0")}
                    </p>
                  ) : null}
                  <p className="break-words text-xl font-extrabold uppercase tracking-tight text-fg">{it.name}</p>
                  {showSong && it.song ? (
                    <p className="break-words text-xs font-bold uppercase tracking-wide text-fg/60">{it.song}</p>
                  ) : null}
                </div>
              )}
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
  return createPortal(
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-base/60 p-4 backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onCancel}
    >
      <motion.div
        className="w-full max-w-sm border-3 border-fg bg-base"
        initial={{ scale: 0.9, y: 20, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-3 border-fg p-3">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.25em] text-fg/50">Confirm {title}</span>
          <button onClick={onCancel} aria-label="Close" className="border-2 border-fg/80 p-1 text-fg/60 hover:border-danger hover:text-danger">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="relative aspect-[3/4] w-full bg-edge">
          {item.photo ? (
            <img src={item.photo} alt={item.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-fg/20">
              <Trophy className="h-16 w-16" />
            </div>
          )}
          {/* Bottom blur fade so the photo dissolves softly into the details */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-base to-transparent backdrop-blur-sm [mask-image:linear-gradient(to_top,black,transparent)]" />
        </div>
        <div className="p-4">
          {item.number != null ? (
            <p className="mb-1 text-lg font-normal uppercase leading-none tracking-[0.15em] text-fg">#{String(item.number).padStart(2, "0")}</p>
          ) : null}
          <p className="mb-4 break-words text-xl font-extrabold uppercase tracking-tight text-fg">{item.name}</p>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={onCancel} disabled={busy} className="border-3 border-fg/80 py-3 text-xs font-extrabold uppercase tracking-[0.15em] text-fg/70 hover:border-fg active:bg-fg/5">
              Cancel
            </button>
            <button
              onClick={onConfirm}
              disabled={busy}
              className="flex items-center justify-center gap-2 border-3 border-fg bg-acid py-3 text-xs font-extrabold uppercase tracking-[0.15em] text-fg shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Confirm
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>,
    document.body,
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
      className="relative overflow-hidden border-4 border-fg bg-fg"
    >
      {/* Full-card 45° number marquee background.
          The band is oversized and rotated about the card center so the
          diagonal lines always cover the whole card regardless of its
          height. Rows keep one shared speed and alternate direction so
          adjacent lines march opposite ways in a continuous sequence. */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-1/2 flex h-[400%] w-[400%] -translate-x-1/2 -translate-y-1/2 -rotate-45 flex-col justify-around">
          {Array.from({ length: 14 }).map((_, row) => {
            const reverse = row % 2 === 1;
            return (
              <div key={row} className="w-full whitespace-nowrap">
                <div
                  className="marquee-track flex w-max"
                  style={{
                    animationDuration: "44s",
                    animationDirection: reverse ? "reverse" : "normal",
                    animationDelay: `${-row * 0.7}s`,
                  }}
                >
                  {Array.from({ length: 40 }).map((_, i) => (
                    <span key={i} className="px-4 text-xl font-extrabold uppercase tracking-[0.1em] text-white/15 sm:text-2xl">
                      {item.number != null ? String(item.number).padStart(2, "0") : "★"}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="relative grid grid-cols-[38%_1fr]">
        {/* Photo left */}
        <div className="relative aspect-[3/4] bg-edge">
          {item.photo ? (
            <img src={item.photo} alt={item.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-fg/20">
              <Trophy className="h-12 w-12" />
            </div>
          )}
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 400, damping: 18, delay: 0.1 }}
            className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center border-2 border-fg bg-acid"
          >
            <Check className="h-5 w-5 text-fg" strokeWidth={3} />
          </motion.span>
        </div>

        {/* Right column: static name in front of the marquee bg */}
        <div className="relative flex min-w-0 flex-col justify-center gap-2 p-3">
          <div className="relative z-10 flex items-start gap-2">
            {cat === "PERFORMANCE" ? (
              <Sparkles className="mt-0.5 h-6 w-6 shrink-0 text-white sm:h-7 sm:w-7" strokeWidth={2} />
            ) : (
              <Crown category={cat} className="mt-0.5 h-6 w-6 shrink-0 text-white sm:h-7 sm:w-7" />
            )}
            <h2 className="text-2xl font-extrabold uppercase leading-tight tracking-tight text-white [overflow-wrap:anywhere] sm:text-3xl">
              {item.name}
            </h2>
          </div>

          {cat === "SINGER" && item.song ? (
            <p className="relative z-10 text-sm font-bold uppercase tracking-wide text-white/80">{item.song}</p>
          ) : null}

          {cat !== "SINGER" && cat !== "PERFORMANCE" && item.number != null ? (
            <p className="relative z-10 text-lg font-normal uppercase leading-none tracking-[0.15em] text-white/80">
              #{String(item.number).padStart(2, "0")}
            </p>
          ) : null}
        </div>
      </div>
    </motion.div>
  );
}

function Summary({
  choices,
  lookup,
  open,
  cats,
  onEdit,
}: {
  choices: Choices;
  lookup: Record<string, Item>;
  open: boolean;
  cats: Category[];
  onEdit: () => void;
}) {
  const rows = cats.map((cat) => ({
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
      <div className="mb-4 flex items-center justify-between border-3 border-fg bg-base p-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-fg/40">Your summary</p>
          <p className="text-2xl font-extrabold">
            {done}
            <span className="text-fg/30">/{rows.length}</span>{" "}
            <span className="text-xs font-bold text-fg/40">CATEGORIES</span>
          </p>
        </div>
        {open && (
          <button
            onClick={onEdit}
            className="flex items-center gap-1.5 border-3 border-fg bg-acid px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
          >
            <Pencil className="h-4 w-4" /> Edit
          </button>
        )}
      </div>

      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.cat} className="flex items-center gap-3 border-3 border-fg/50 bg-base p-2">
            <div className="h-16 w-12 shrink-0 overflow-hidden border-2 border-fg/50 bg-edge">
              {r.picked?.photo ? (
                <img src={r.picked.photo} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-fg/15">
                  <Trophy className="h-5 w-5" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-fg/40">{r.label}</p>
              <p className={`break-words text-sm font-extrabold uppercase ${r.picked ? "text-fg" : "text-fg/30"}`}>
                {r.picked ? r.picked.name : "— not voted —"}
              </p>
            </div>
            {r.picked ? <Check className="h-5 w-5 shrink-0 text-accent" strokeWidth={3} /> : <ChevronRight className="h-5 w-5 shrink-0 text-fg/20" />}
          </div>
        ))}
      </div>
    </motion.div>
  );
}
