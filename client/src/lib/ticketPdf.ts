import jsPDF from "jspdf";
import { qrDataURL, qrPayload, type TicketData } from "../components/QRTicket";

/** A4 page geometry in millimetres. */
const A4 = { w: 210, h: 297 };
const MARGIN = 8;
const GAP = 3;
/** Ticket size: 3 in parallel across the page width. */
const TICKET = { w: 62, h: 42 };
const COLS = 3;
const ROWS = Math.max(1, Math.floor((A4.h - MARGIN * 2 + GAP) / (TICKET.h + GAP)));

/** Preload the university logo as a data URL so it can be stamped on each ticket. */
async function loadLogo(): Promise<string | null> {
  try {
    const res = await fetch("/logo.png");
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result as string);
      fr.onerror = reject;
      fr.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/** Dark navy matching the on-screen ticket background (--fg). */
const FG: [number, number, number] = [11, 26, 38];
const WHITE: [number, number, number] = [255, 255, 255];

/**
 * Draw one ticket at (x, y) on the current page. Mirrors the QRTicket layout:
 * dark card, logo + heading stack on the left, QR on the right. All positions
 * are derived from the card size so nothing overflows.
 */
function drawTicket(
  doc: jsPDF,
  qr: string,
  logo: string | null,
  x: number,
  y: number,
) {
  const { w, h } = TICKET;
  const inset = 3;

  // Card background + border.
  doc.setFillColor(...FG);
  doc.setDrawColor(...FG);
  doc.setLineWidth(0.5);
  doc.rect(x, y, w, h, "FD");

  // QR panel on the right (white plate), square, inset top/bottom.
  const qrSize = h - inset * 2;
  const qrX = x + w - inset - qrSize;
  const qrY = y + inset;
  doc.setFillColor(...WHITE);
  doc.rect(qrX, qrY, qrSize, qrSize, "F");
  doc.addImage(qr, "PNG", qrX + 0.7, qrY + 0.7, qrSize - 1.4, qrSize - 1.4);

  // Left column bounds.
  const tx = x + inset;
  const textW = qrX - inset - tx; // width available before the QR plate

  // Logo at the top.
  const logoSize = 7;
  let ty = y + inset + logoSize;
  if (logo) {
    doc.addImage(logo, "PNG", tx, y + inset, logoSize, logoSize);
  }
  ty += 3.5;

  // Heading (may wrap within textW; advance by the real line count).
  doc.setTextColor(...WHITE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.6);
  const heading = "FRESHER WELCOME 2026-2027";
  const headingLines = doc.splitTextToSize(heading, textW).length;
  doc.text(heading, tx, ty, { maxWidth: textW });
  ty += headingLines * 3 + 1.6;

  // University, smaller + muted.
  doc.setFont("helvetica", "normal");
  doc.setFontSize(4.2);
  doc.setTextColor(200, 214, 224);
  const uni = "UNIVERSITY OF COMPUTER STUDIES, MANDALAY";
  const uniLines = doc.splitTextToSize(uni, textW).length;
  doc.text(uni, tx, ty, { maxWidth: textW });
  ty += uniLines * 2.1 + 1.2;

  // Date.
  doc.text("29 DEC 2026", tx, ty, { maxWidth: textW });
}

/**
 * Build a multi-page A4 PDF packing as many tickets per page as fit and
 * trigger a download. QR images are generated up front.
 */
export async function downloadTicketsPDF(tickets: TicketData[], filename = "qr-tickets.pdf"): Promise<void> {
  if (!tickets.length) return;

  const [logo, qrs] = await Promise.all([
    loadLogo(),
    Promise.all(tickets.map((t) => qrDataURL(qrPayload(t), 480))),
  ]);

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const perPage = COLS * ROWS;
  const originX = MARGIN;
  const originY = MARGIN;

  for (let i = 0; i < tickets.length; i++) {
    const slot = i % perPage;
    if (i > 0 && slot === 0) doc.addPage();
    const col = slot % COLS;
    const row = Math.floor(slot / COLS);
    const x = originX + col * (TICKET.w + GAP);
    const y = originY + row * (TICKET.h + GAP);
    drawTicket(doc, qrs[i], logo, x, y);
  }

  doc.save(filename);
}
