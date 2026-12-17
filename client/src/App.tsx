import { Routes, Route } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import ScanPage from "./pages/ScanPage";
import VotePage from "./pages/VotePage";
import AdminPage from "./pages/AdminPage";
import { useBackgroundParallax } from "./components/Parallax";

/** Fixed background layers that drift with window scroll (parallax depth). */
function ParallaxBackground() {
  const { grid, glowA, glowB } = useBackgroundParallax();
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <motion.div
        style={{ backgroundPosition: grid }}
        className="absolute inset-0 [background-image:linear-gradient(rgba(198,255,0,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(198,255,0,0.06)_1px,transparent_1px)] [background-size:32px_32px]"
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
          <Route path="/" element={<ScanPage />} />
          <Route path="/vote" element={<VotePage />} />
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </AnimatePresence>
    </>
  );
}
