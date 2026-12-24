import jsPDF from "jspdf";
import { qrDataURL, qrPayload, splitTicketId, type TicketData } from "../components/QRTicket";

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
  ticket: TicketData,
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

  // Bottom block anchored to the card bottom: the date is the lowest line, the
  // university text sits above it and may wrap to 2 lines. Stacking upward from
  // the bottom guarantees they never overlap or clip.
  doc.setFont("helvetica", "normal");
  doc.setFontSize(3.9);
  const uni = "UNIVERSITY OF COMPUTER STUDIES, MANDALAY";
  const uniLines: string[] = doc.splitTextToSize(uni, textW);
  const uniLineH = 1.5; // tighter gap between wrapped university lines
  const dateLineH = 2.0;
  const bottomPad = 2.0; // date sits a little lower, closer to the card bottom
  const dateY = y + h - bottomPad - dateLineH; // baseline of the date line
  const uniGapToDate = 3.0; // breathing room so the university block sits higher
  const uniFirstY = dateY - uniGapToDate - (uniLines.length - 1) * uniLineH;

  // Logo at the top.
  const logoSize = 7;
  let ty = y + inset + logoSize;
  if (logo) {
    doc.addImage(logo, "PNG", tx, y + inset, logoSize, logoSize);
  }
  ty += 3.2;

  // Heading (may wrap within textW; advance by the real line count).
  doc.setTextColor(...WHITE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.4);
  const heading = "FRESHER WELCOME 2026-2027";
  const headingLines = doc.splitTextToSize(heading, textW).length;
  doc.text(heading, tx, ty, { maxWidth: textW });
  ty += headingLines * 3 - 0.6;

  // Ticket number under the heading: jersey style, rendered to an image so the
  // double outline stays crisp in print. Only the numeric part is drawn. Kept
  // clear of the university block with a little breathing room.
  const id = splitTicketId(ticket.student_id);
  const gapBelowNum = 2.6; // spacing between the number and the university text
  const uniTop = uniFirstY - uniLineH; // top edge of the university block
  const avail = uniTop - ty - gapBelowNum;
  const numH = Math.max(5, Math.min(9.5, avail));
  if (id.number) {
    const img = jerseyNumberImage(id.number);
    const imgW = (numH * img.w) / img.h;
    // Pull the number up a touch so it hugs the heading.
    doc.addImage(img.url, "PNG", tx, ty - 0.6, imgW, numH * 1.02);
  }

  // University, smaller + muted (may wrap; anchored above the date).
  // Draw each wrapped line manually so the spacing is in mm, not a font-size
  // multiplier (which caused the lines to overlap).
  doc.setFont("helvetica", "normal");
  doc.setFontSize(3.9);
  doc.setTextColor(200, 214, 224);
  uniLines.forEach((line, i) => {
    doc.text(line, tx, uniFirstY + i * uniLineH);
  });

  // Date (anchored to the bottom).
  doc.text("29 DEC 2026", tx, dateY, { maxWidth: textW });
}

/**
 * Render the ticket number to a PNG data URL. Plain white text (no outline) in
 * the Graduate display font; falls back to a bold sans if the font is not loaded.
 */
function jerseyNumberImage(number: string): { url: string; w: number; h: number } {
  const scale = 12; // px per mm-ish, high-res for print
  const fontPx = 100;
  const pad = 6; // small margin so the glyph edges are not cut
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;

  ctx.font = `700 ${fontPx}px "Graduate", "JetBrains Mono", monospace`;
  const metrics = ctx.measureText(number);
  const textW = Math.ceil(metrics.width);

  canvas.width = (textW + pad * 2) * scale;
  canvas.height = (fontPx + pad * 2) * scale;
  ctx.scale(scale, scale);

  // Re-set after resize (canvas reset clears state).
  ctx.font = `700 ${fontPx}px "Graduate", "JetBrains Mono", monospace`;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(number, pad, pad + fontPx * 0.8);

  return {
    url: canvas.toDataURL("image/png"),
    w: (textW + pad * 2) / fontPx,
    h: (fontPx + pad * 2) / fontPx,
  };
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

  // Make sure the jersey font is ready before drawing numbers to canvas.
  try {
    await document.fonts.ready;
  } catch {
    /* ignore */
  }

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
    drawTicket(doc, qrs[i], logo, tickets[i], x, y);
  }

  doc.save(filename);
}
