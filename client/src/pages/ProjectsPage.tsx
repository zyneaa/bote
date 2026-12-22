import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, FolderGit2, Loader2 } from "lucide-react";
import { api, type Project } from "../lib/api";
import { PublicHeader } from "../components/PublicHeader";
import { Meteors, RevealText, SpotlightCard } from "../components/Aceternity";
import { Ticker } from "../components/ui";

export default function ProjectsPage() {
  const nav = useNavigate();
  const [projects, setProjects] = useState<Project[] | null>(null);

  useEffect(() => {
    api.showcase().then((s) => setProjects(s.projects)).catch(() => setProjects([]));
  }, []);

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Ticker text="PROJECT SHOWCASE · EXPLORE OUR FRESHER BUILDS" />
      <PublicHeader />

      <div className="relative mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-5 sm:py-8">
        <Meteors count={10} className="-z-0 opacity-60" />

        <div className="relative mb-6">
          <p className="mb-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.3em] text-fg/40">
            <FolderGit2 className="h-3.5 w-3.5" /> Project showcase
          </p>
          <h1 className="text-2xl font-extrabold uppercase leading-none tracking-tight text-fg sm:text-4xl">
            <RevealText text="Student Projects" />
          </h1>
        </div>

        {projects === null ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : !projects.length ? (
          <p className="py-16 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-fg/30">
            No projects yet
          </p>
        ) : (
          <div className="relative divide-y divide-fg/15 border-b border-fg/15">
            {projects
              .filter((p) => p.active)
              .map((p, i) => (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ delay: i * 0.06, duration: 0.4, ease: "easeOut" }}
                >
                  <SpotlightCard className="bg-transparent">
                    <button onClick={() => nav(`/projects/${p.id}`)} className="flex w-full gap-4 py-4 text-left sm:gap-5">
                      <div className="relative aspect-[16/10] w-32 shrink-0 overflow-hidden bg-edge sm:w-48">
                        {p.cover_photo ? (
                          <img src={p.cover_photo} alt={p.name} className="h-full w-full object-cover transition duration-500 group-hover/spotlight:scale-105" loading="lazy" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-fg/20">
                            <FolderGit2 className="h-8 w-8" />
                          </div>
                        )}
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <h2 className="text-lg font-extrabold uppercase leading-tight tracking-tight text-fg">{p.name}</h2>
                        {p.team ? (
                          <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-fg/40">{p.team}</p>
                        ) : null}
                        {p.description ? (
                          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-fg/60 sm:line-clamp-3">{p.description}</p>
                        ) : null}
                        <span className="mt-auto flex items-center gap-1.5 pt-3 text-[10px] font-extrabold uppercase tracking-[0.15em] text-accent">
                          View project <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </button>
                  </SpotlightCard>
                </motion.div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
