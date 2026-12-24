import { Link } from "react-router-dom";
import { motion } from "framer-motion";

/** 404 — shown for any unknown route. */
export default function NotFoundPage() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center px-4 text-center">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="w-full max-w-md border-3 border-fg bg-base p-8 shadow-hard"
      >
        <p className="font-mono text-7xl font-extrabold leading-none tracking-tight text-fg sm:text-8xl">404</p>
        <h1 className="mt-4 text-lg font-extrabold uppercase tracking-[0.2em] text-fg">Page not found</h1>
        <p className="mt-2 text-xs font-bold uppercase tracking-[0.15em] text-fg/50">
          This page doesn&apos;t exist or has moved.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center justify-center gap-2 border-3 border-fg bg-acid px-5 py-3 text-xs font-extrabold uppercase tracking-[0.2em] text-fg shadow-hard-white transition active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
        >
          Back to home
        </Link>
      </motion.div>
    </div>
  );
}
