import { useEffect, useState } from "react";
import QRCode from "qrcode";

export type TicketData = {
  student_id: string;
  name: string;
  nrc: string;
};

/** QR payload the login scanner accepts: "student_id;nrc". */
export function qrPayload(t: TicketData): string {
  return `${t.student_id};${t.nrc}`;
}

/** Render a QR to a data URL (PNG). Shared by the on-screen and PDF renderers. */
export async function qrDataURL(text: string, size = 512): Promise<string> {
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: size,
    color: { dark: "#0b1a26", light: "#ffffff" },
  });
}

/**
 * A single QR ticket. Visual language mirrors the /vote "chosen" card: dark
 * card with a faint diagonal marquee of the university logo behind the content.
 * Left: event heading + university name + the student's id/nrc. Right: the QR.
 */
export default function QRTicket({ ticket }: { ticket: TicketData }) {
  const [qr, setQr] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    qrDataURL(qrPayload(ticket), 512)
      .then((url) => alive && setQr(url))
      .catch(() => alive && setQr(null));
    return () => {
      alive = false;
    };
  }, [ticket.student_id, ticket.nrc]);

  return (
    <div className="relative overflow-hidden border-4 border-fg bg-fg">
      {/* Diagonal marquee of the university logo, faint white — echoes the moving
          candidate-number band on the /vote card. Static here. */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-1/2 flex h-[400%] w-[400%] -translate-x-1/2 -translate-y-1/2 -rotate-45 flex-col justify-around">
          {Array.from({ length: 12 }).map((_, row) => (
            <div key={row} className="w-full whitespace-nowrap">
              <div className="flex w-max">
                {Array.from({ length: 40 }).map((_, i) => (
                  <img
                    key={i}
                    src="/logo.png"
                    alt=""
                    className="mx-4 h-8 w-8 opacity-[0.08] [filter:brightness(0)_invert(1)] sm:h-9 sm:w-9"
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="relative grid grid-cols-[1fr_auto] items-center gap-4 p-4">
        {/* Left: heading stack (identity lines intentionally omitted) */}
        <div className="relative z-10 flex min-w-0 flex-col gap-2.5">
          <img src="/logo.png" alt="" className="h-9 w-9 object-contain [filter:brightness(0)_invert(1)]" />
          <h2 className="text-base font-extrabold uppercase leading-snug tracking-tight text-white sm:text-lg">
            Fresher Welcome
            <br />
            2026-2027
          </h2>
          <div className="space-y-1.5">
            <p className="text-[9px] font-bold uppercase leading-snug tracking-[0.08em] text-white/70">
              University of Computer Studies, Mandalay
            </p>
            <p className="text-[9px] font-bold uppercase leading-snug tracking-[0.08em] text-white/60">
              29 Dec 2026
            </p>
          </div>
        </div>

        {/* Right: QR */}
        <div className="relative z-10 shrink-0 border-3 border-white bg-white p-2">
          {qr ? (
            <img src={qr} alt="QR ticket" className="h-24 w-24 sm:h-28 sm:w-28" />
          ) : (
            <div className="h-24 w-24 animate-pulse bg-fg/10 sm:h-28 sm:w-28" />
          )}
        </div>
      </div>
    </div>
  );
}
