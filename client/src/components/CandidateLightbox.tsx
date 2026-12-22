import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Vote, X } from "lucide-react";

export interface ZoomItem {
  id: string;
  name: string;
  photo: string;
  number?: number | null;
  song?: string;
}

/** Plain tap-to-zoom viewer for a single image (no caption / vote action). */
export function ImageLightbox({ src, alt, onClose }: { src: string | null; alt?: string; onClose: () => void }) {
  return createPortal(
    <AnimatePresence>
      {src && (
        <motion.div
          key="imglb"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
        >
          <div className="absolute inset-0 bg-base/70 backdrop-blur-xl" />
          <motion.div
            className="relative z-10 flex max-h-full w-auto max-w-full items-center justify-center"
            initial={{ scale: 0.72, opacity: 0, y: 24 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.82, opacity: 0, y: 16 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={src}
              alt={alt ?? ""}
              className="max-h-[88dvh] max-w-full border-3 border-fg bg-base object-contain shadow-[10px_10px_0_#0b1a26]"
            />
            <button
              onClick={onClose}
              aria-label="Close"
              className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center border-3 border-fg bg-base text-fg hover:bg-danger hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/**
 * Tap-to-zoom viewer: the tapped candidate expands to fill most of the screen
 * (already-visible neighbours stay put and blur behind it).
 */
export function CandidateLightbox({
  item,
  onClose,
  onVote,
}: {
  item: ZoomItem | null;
  onClose: () => void;
  onVote?: () => void;
}) {
  return createPortal(
    <AnimatePresence>
      {item && (
        <motion.div
          key="lb"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
        >
          {/* Blurred backdrop */}
          <div className="absolute inset-0 bg-base/60 backdrop-blur-xl" />

          <motion.div
            className="relative z-10 flex max-h-full w-full max-w-3xl flex-col overflow-hidden border-3 border-fg bg-base shadow-[10px_10px_0_#0b1a26]"
            initial={{ scale: 0.72, opacity: 0, y: 24 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.82, opacity: 0, y: 16 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative min-h-0 flex-1 overflow-hidden bg-edge">
              {item.photo ? (
                <img
                  src={item.photo}
                  alt={item.name}
                  className="mx-auto max-h-[68vh] w-full object-contain"
                />
              ) : (
                <div className="flex h-64 w-full items-center justify-center text-fg/15 text-6xl">?</div>
              )}

              <button
                onClick={onClose}
                aria-label="Close"
                className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center border-3 border-fg bg-base text-fg hover:bg-danger hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="border-t-3 border-fg p-4">
              {item.number != null ? (
                <p className="text-sm font-normal uppercase leading-none tracking-[0.15em] text-accent">
                  #{String(item.number).padStart(2, "0")}
                </p>
              ) : null}
              <p className="mt-1 text-2xl font-extrabold uppercase leading-tight tracking-tight text-fg [overflow-wrap:anywhere] sm:text-3xl">
                {item.name}
              </p>
              {item.song ? (
                <p className="mt-1 text-sm font-bold uppercase tracking-wide text-fg/60">{item.song}</p>
              ) : null}
              {onVote && (
                <button
                  onClick={onVote}
                  className="mt-3 flex w-full items-center justify-center gap-2 border-3 border-fg bg-acid py-3 text-xs font-extrabold uppercase tracking-[0.15em] text-fg shadow-hard-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
                >
                  <Vote className="h-4 w-4" /> Vote now
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
