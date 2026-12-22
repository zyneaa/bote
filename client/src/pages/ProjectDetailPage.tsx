import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, FolderGit2, Loader2, Users } from "lucide-react";
import { api, type Project } from "../lib/api";
import { PublicHeader } from "../components/PublicHeader";
import { SpotlightCard } from "../components/Aceternity";
import { ImageLightbox } from "../components/CandidateLightbox";
import { Ticker } from "../components/ui";

export default function ProjectDetailPage() {
  const nav = useNavigate();
  const { id } = useParams();
  const [project, setProject] = useState<Project | null | undefined>(undefined);
  const [zoom, setZoom] = useState<string | null>(null);

  useEffect(() => {
    api
      .showcase()
      .then((s) => setProject(s.projects.find((p) => p.id === id) ?? null))
      .catch(() => setProject(null));
  }, [id]);

  if (project === undefined) {
    return (
      <div className="flex h-[100dvh] items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin" />
      </div>
    );
  }
  if (project === null) {
    return (
      <div className="flex min-h-[100dvh] flex-col">
        <PublicHeader />
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-fg/40">Project not found</p>
          <button onClick={() => nav("/projects")} className="border-3 border-fg bg-acid px-4 py-2 text-xs font-extrabold uppercase tracking-[0.15em] text-fg">
            Back to projects
          </button>
        </div>
      </div>
    );
  }

  const gallery = project.photos.filter(Boolean);
  const members = project.members
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name = "", year = "", roll = ""] = line.split("|").map((s) => s.trim());
      return { name, year, roll };
    });

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Ticker text={`PROJECT · ${project.name.toUpperCase()}`} />
      <PublicHeader />

      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-5 sm:py-8">
        <button
          onClick={() => nav("/projects")}
          className="mb-4 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-fg/50 hover:text-fg"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> All projects
        </button>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: "easeOut" }}>
          {/* Cover */}
          <SpotlightCard className="border-3 border-fg bg-edge">
            <button
              type="button"
              onClick={() => project.cover_photo && setZoom(project.cover_photo)}
              className="relative block aspect-[16/9] w-full bg-edge"
              aria-label="Zoom cover photo"
            >
              {project.cover_photo ? (
                <img src={project.cover_photo} alt={project.name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-fg/20">
                  <FolderGit2 className="h-16 w-16" />
                </div>
              )}
            </button>
          </SpotlightCard>

          <div className="mt-4 border-0 bg-base p-0 sm:p-0">
            <h1 className="text-2xl font-extrabold uppercase leading-tight tracking-tight text-fg sm:text-3xl">{project.name}</h1>
            {project.team ? (
              <p className="mt-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-fg/50">
                <Users className="h-3.5 w-3.5" /> {project.team}
              </p>
            ) : null}
            {project.description ? (
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-fg/70">{project.description}</p>
            ) : null}
          </div>

          {/* Members */}
          {members.length ? (
            <div className="mt-6">
              <p className="mb-3 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.3em] text-fg/40">
                <Users className="h-3.5 w-3.5" /> Members
              </p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                {members.map((m, i) => (
                  <motion.div
                    key={`${m.roll}-${i}`}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ delay: i * 0.05, duration: 0.35, ease: "easeOut" }}
                    className="min-w-0"
                  >
                    <p className="break-words text-sm font-extrabold uppercase tracking-tight text-fg">{m.name}</p>
                    {m.year ? (
                      <p className="truncate text-[10px] font-bold uppercase tracking-[0.15em] text-fg/50">{m.year}</p>
                    ) : null}
                    {m.roll ? (
                      <p className="truncate font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-fg/50">{m.roll}</p>
                    ) : null}
                  </motion.div>
                ))}
              </div>
            </div>
          ) : null}

          {/* Gallery — horizontal scrolling succession */}
          {gallery.length ? (
            <div className="mt-6">
              <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.3em] text-fg/40">
                Gallery · {gallery.length} photos
              </p>
              <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {gallery.map((src, i) => (
                  <motion.button
                    key={`${src}-${i}`}
                    type="button"
                    onClick={() => setZoom(src)}
                    initial={{ opacity: 0, scale: 0.94 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ delay: i * 0.05, duration: 0.35, ease: "easeOut" }}
                    className="relative aspect-[4/3] w-72 shrink-0 snap-start overflow-hidden bg-edge sm:w-96"
                  >
                    <img src={src} alt={`${project.name} ${i + 1}`} className="h-full w-full object-cover transition duration-500 hover:scale-105" loading="lazy" />
                  </motion.button>
                ))}
              </div>
            </div>
          ) : null}
        </motion.div>
      </div>

      <ImageLightbox src={zoom} alt={project.name} onClose={() => setZoom(null)} />
    </div>
  );
}
