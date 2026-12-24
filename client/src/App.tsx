import { Routes, Route } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import LandingPage from "./pages/LandingPage";
import ProjectsPage from "./pages/ProjectsPage";
import ProjectDetailPage from "./pages/ProjectDetailPage";
import EsportsPage from "./pages/EsportsPage";
import EsportsTeamsPage from "./pages/EsportsTeamsPage";
import EsportsTeamDetailPage from "./pages/EsportsTeamDetailPage";
import EsportsGamePage from "./pages/EsportsGamePage";
import EsportsStandingsPage from "./pages/EsportsStandingsPage";
import EsportsBracketPage from "./pages/EsportsBracketPage";
import ScanPage from "./pages/ScanPage";
import VotePage from "./pages/VotePage";
import SelectionsPage from "./pages/SelectionsPage";
import SingerPage from "./pages/SingerPage";
import PerformancePage from "./pages/PerformancePage";
import CreditsPage from "./pages/CreditsPage";
import AdminPage from "./pages/AdminPage";
import SpinPage from "./pages/SpinPage";
import NotFoundPage from "./pages/NotFoundPage";
import { useBackgroundParallax } from "./components/Parallax";

/** Fixed background layers that drift with window scroll (parallax depth). */
function ParallaxBackground() {
  const { grid, glowA, glowB } = useBackgroundParallax();
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <motion.div
        style={{ backgroundPosition: grid }}
        className="absolute inset-0 [background-image:linear-gradient(rgba(71,181,255,0.10)_1px,transparent_1px),linear-gradient(90deg,rgba(71,181,255,0.10)_1px,transparent_1px)] [background-size:32px_32px]"
      />
      <motion.div style={{ y: glowA }} className="absolute -left-1/3 top-[-10%] h-[60vh] w-[60vh] rounded-full bg-acid/10 blur-[120px]" />
      <motion.div style={{ y: glowB }} className="absolute -right-1/4 bottom-[-10%] h-[50vh] w-[50vh] rounded-full bg-cyan/10 blur-[120px]" />
    </div>
  );
}

export default function App() {
  return (
    <>
      <ParallaxBackground />
      <AnimatePresence mode="wait">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
          <Route path="/esports" element={<EsportsPage />} />
          <Route path="/esports/teams" element={<EsportsTeamsPage />} />
          <Route path="/esports/teams/:id" element={<EsportsTeamDetailPage />} />
          <Route path="/esports/games/:slug" element={<EsportsGamePage />} />
          <Route path="/esports/games/:slug/standings" element={<EsportsStandingsPage />} />
          <Route path="/esports/games/:slug/bracket" element={<EsportsBracketPage />} />
          <Route path="/login" element={<ScanPage />} />
          <Route path="/selections" element={<SelectionsPage />} />
          <Route path="/singer" element={<SingerPage />} />
          <Route path="/performance" element={<PerformancePage />} />
          <Route path="/credits" element={<CreditsPage />} />
          <Route path="/vote" element={<VotePage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/spin" element={<SpinPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AnimatePresence>
    </>
  );
}
