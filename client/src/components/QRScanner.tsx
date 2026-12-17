import { useEffect, useRef, useState } from "react";
import { BrowserQRCodeReader, type IScannerControls } from "@zxing/browser";
import { Camera, CameraOff, Loader2 } from "lucide-react";

/** Live QR scanner. Calls onResult(rawText) once, then stops the camera. */
export default function QRScanner({ onResult, disabled }: { onResult: (raw: string) => void; disabled?: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const handled = useRef(false);
  const [active, setActive] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function start() {
    setErr(null);
    handled.current = false;
    try {
      const reader = new BrowserQRCodeReader();
      const controls = await reader.decodeFromVideoDevice(undefined, videoRef.current!, (result, _e, ctrl) => {
        if (result && !handled.current) {
          handled.current = true;
          ctrl.stop();
          onResult(result.getText());
        }
      });
      controlsRef.current = controls;
      setActive(true);
    } catch (e) {
      const msg = (e as Error).message || "";
      setErr(
        /denied|permission/i.test(msg)
          ? "CAMERA DENIED — allow it in browser settings or use manual entry"
          : /NotFound|no.*camera|DevicesNotFound/i.test(msg)
            ? "NO CAMERA — use manual entry"
            : "CAMERA ERROR — use manual entry",
      );
      setActive(false);
    }
  }

  function stop() {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setActive(false);
  }

  useEffect(() => () => stop(), []);

  return (
    <div className="relative border-3 border-white/80 bg-black">
      <div className="relative aspect-square w-full overflow-hidden">
        <video ref={videoRef} className="h-full w-full object-cover [filter:contrast(1.15)_saturate(1.3)]" muted playsInline />

        {/* Grid overlay */}
        <div className="pointer-events-none absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(198,255,0,0.5)_1px,transparent_1px),linear-gradient(90deg,rgba(198,255,0,0.5)_1px,transparent_1px)] [background-size:24px_24px]" />

        {!active && !err && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-white/60">
            <Camera className="h-12 w-12 text-acid" strokeWidth={1.5} />
            <button
              onClick={start}
              disabled={disabled}
              className="border-3 border-black bg-acid px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.2em] text-black shadow-hard-white transition active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-40"
            >
              Enable Camera
            </button>
          </div>
        )}

        {active && (
          <>
            {/* Corner brackets + scanning bar */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative h-3/5 w-3/5">
                <span className="absolute -left-1 -top-1 h-6 w-6 border-l-3 border-t-3 border-acid" />
                <span className="absolute -right-1 -top-1 h-6 w-6 border-r-3 border-t-3 border-acid" />
                <span className="absolute -bottom-1 -left-1 h-6 w-6 border-b-3 border-l-3 border-acid" />
                <span className="absolute -bottom-1 -right-1 h-6 w-6 border-b-3 border-r-3 border-acid" />
                <div className="scanline h-[3px] w-full bg-acid shadow-[0_0_12px_#c6ff00]" />
              </div>
            </div>
            <button
              onClick={stop}
              className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1.5 border-3 border-white/80 bg-black px-4 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-white"
            >
              <CameraOff className="h-3.5 w-3.5" /> Stop
            </button>
          </>
        )}

        {disabled && active && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70">
            <Loader2 className="h-10 w-10 animate-spin text-acid" />
          </div>
        )}
      </div>

      {err && (
        <div className="border-t-3 border-danger bg-danger/10 p-3 text-center text-[11px] font-bold uppercase tracking-wider text-danger">
          {err}
        </div>
      )}
    </div>
  );
}
