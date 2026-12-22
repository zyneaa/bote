import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Crown as CrownIcon, FolderGit2, Gamepad2, KeyRound, MicVocal, Sparkles, Trophy, Award } from "lucide-react";
import { session } from "../lib/api";
import { Ticker } from "../components/ui";
import { Meteors, RevealText, SpotlightCard, CardGlow } from "../components/Aceternity";

type Kind = "projects" | "esports" | "selections" | "singer" | "performance" | "credits";

type Section = {
  kind: Kind;
  to: string;
  title: string;
  desc: string;
  auth?: boolean;
};

// Landing order: projects, e-sports, selections, singer, performance, credits.
const SECTIONS: Section[] = [
  { kind: "projects", to: "/projects", title: "Projects", desc: "Explore the fresher project showcase" },
  { kind: "esports", to: "/esports", title: "E-Sports", desc: "Teams & standings" },
  { kind: "selections", to: "/selections", title: "Selections", desc: "King · Queen · Prince · Princess", auth: true },
  { kind: "singer", to: "/singer", title: "Singer", desc: "Vote for your favourite voice", auth: true },
  { kind: "performance", to: "/performance", title: "Performance", desc: "Vote for the best show", auth: true },
  { kind: "credits", to: "/credits", title: "Organizer Team", desc: "The people behind the event" },
];

/** Public landing hub: a distinct card for every section of the event. */
export default function LandingPage() {
  const nav = useNavigate();

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Ticker text="UCSM FRESHER WELCOME 2026-2027 · PROJECTS · E-SPORTS · SELECTIONS · SINGER · PERFORMANCE" />

      <div className="relative flex flex-1 flex-col items-center px-4 py-8 sm:px-6 sm:py-12">
        <Meteors count={16} className="opacity-70" />

        <motion.div
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 24 }}
          className="relative w-full max-w-3xl"
        >
          {/* Masthead */}
          <div className="mb-6 border-3 border-fg bg-fg p-4 text-white">
            <div className="flex items-stretch gap-4">
              <img
                src="/logo.png"
                alt="University logo"
                className="h-16 w-16 shrink-0 self-stretch object-contain sm:h-20 sm:w-20"
              />
              <div className="flex flex-1 flex-col justify-center gap-1.5">
                <h1 className="text-xl font-extrabold uppercase leading-none tracking-tight text-white sm:text-3xl">
                  <RevealText text="FRESHER WELCOME" />
                  <span className="text-white">.</span>
                </h1>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-white">2026-2027</p>
              </div>
            </div>
            <p className="mt-2 text-xs uppercase tracking-[0.2em] text-white/70">
              university of computer studies, mandalay
            </p>
          </div>

          {/* Section icon marquee: one icon per landing section, gently animated */}
          <div className="mb-6 flex items-center justify-center gap-6 sm:gap-9">
            {[
              { Icon: FolderGit2, label: "Projects" },
              { Icon: Gamepad2, label: "E-Sports" },
              { Icon: CrownIcon, label: "Selections" },
              { Icon: MicVocal, label: "Singer" },
              { Icon: Sparkles, label: "Performance" },
              { Icon: Award, label: "Organizer Team" },
            ].map(({ Icon, label }, i) => (
              <motion.span
                key={label}
                initial={{ opacity: 0, scale: 0.5, rotate: -14 }}
                animate={{ opacity: 1, scale: 1, rotate: 0, y: [0, -4, 0] }}
                transition={{
                  opacity: { type: "spring", stiffness: 400, damping: 18, delay: 0.1 + i * 0.07 },
                  scale: { type: "spring", stiffness: 400, damping: 18, delay: 0.1 + i * 0.07 },
                  rotate: { type: "spring", stiffness: 400, damping: 18, delay: 0.1 + i * 0.07 },
                  y: { duration: 2 + i * 0.25, repeat: Infinity, ease: "easeInOut", delay: 0.1 + i * 0.07 },
                }}
                className="text-fg"
                title={label}
              >
                <Icon className="h-6 w-6 sm:h-8 sm:w-8" strokeWidth={2} />
              </motion.span>
            ))}
          </div>

          {/* Section cards, each with its own layout */}
          <div className="grid gap-4 sm:grid-cols-2">
            {SECTIONS.map((s, i) => (
              <motion.div
                key={s.kind}
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ delay: i * 0.07, duration: 0.45, ease: "easeOut" }}
              >
                <SectionCard section={s} onOpen={() => nav(s.to)} />
              </motion.div>
            ))}
          </div>

          {/* Primary action: enter the ballot, or sign in if not yet authed. */}
          {session.voterToken() ? (
            <button
              onClick={() => nav("/vote")}
              className="mt-6 flex w-full items-center justify-center gap-2 border-3 border-fg bg-acid py-4 text-sm font-extrabold uppercase tracking-[0.2em] text-fg shadow-hard-white transition active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
            >
              <KeyRound className="h-5 w-5" /> Enter ballot <ArrowRight className="h-5 w-5" />
            </button>
          ) : (
            <button
              onClick={() => nav("/login", { state: { from: "/vote" } })}
              className="mt-6 flex w-full items-center justify-center gap-2 border-3 border-fg bg-acid py-4 text-sm font-extrabold uppercase tracking-[0.2em] text-fg shadow-hard-white transition active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
            >
              <KeyRound className="h-5 w-5" /> Sign in to vote <ArrowRight className="h-5 w-5" />
            </button>
          )}

          <p className="mt-6 flex items-center justify-center gap-2 text-center text-[10px] uppercase tracking-[0.25em] text-fg/40">
            <Trophy className="h-3.5 w-3.5" /> selections, singer & performance voting need student sign-in
          </p>
        </motion.div>
      </div>
    </div>
  );
}

/** One landing card; layout/accent differs per section for a distinct UI. */
function SectionCard({ section, onOpen }: { section: Section; onOpen: () => void }) {
  if (section.kind === "selections") {
    // Crown hero: dark banner, crown row.
    return (
      <SpotlightCard className="h-full border-3 border-fg bg-fg text-white">
        <CardGlow dir="left" />
        <button onClick={onOpen} className="relative flex h-full w-full flex-col gap-3 p-5 text-left">
          <div className="flex items-center gap-3">
            <CrownIcon className="h-8 w-8 text-white" strokeWidth={1.75} />
          </div>
          <h2 className="text-xl font-extrabold uppercase leading-tight tracking-tight text-white">{section.title}</h2>
          <p className="text-[11px] uppercase tracking-wide text-white/70">{section.desc}</p>
          <span className="mt-auto flex items-center gap-1.5 pt-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-white">
            View <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </button>
      </SpotlightCard>
    );
  }

  // All other sections share the same icon-tile layout.
  const meta: Record<Exclude<Kind, "selections">, { Icon: typeof FolderGit2; glow: "top-right" | "bottom-left" | "top-left" | "bottom-right" }> = {
    projects: { Icon: FolderGit2, glow: "top-right" },
    esports: { Icon: Gamepad2, glow: "bottom-left" },
    singer: { Icon: MicVocal, glow: "top-left" },
    performance: { Icon: Sparkles, glow: "bottom-right" },
    credits: { Icon: Award, glow: "top-right" },
  };
  const { Icon, glow } = meta[section.kind];
  return (
    <SpotlightCard className="h-full border-3 border-fg bg-base">
      <CardGlow dir={glow} />
      <button onClick={onOpen} className="relative flex h-full w-full flex-col gap-3 p-5 text-left">
        <div className="flex items-center justify-between">
          <div className="flex h-12 w-12 items-center justify-center border-3 border-fg bg-acid">
            <Icon className="h-6 w-6 text-fg" strokeWidth={2} />
          </div>
        </div>
        <h2 className="text-xl font-extrabold uppercase leading-tight tracking-tight text-fg">{section.title}</h2>
        <p className="text-[11px] uppercase tracking-wide text-fg/50">{section.desc}</p>
        <span className="mt-auto flex items-center gap-1.5 pt-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-accent">
          View <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </button>
    </SpotlightCard>
  );
}
