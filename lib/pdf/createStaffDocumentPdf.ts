import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { formatSignedAt, type StaffDocument } from "@/lib/documents/types";

const W = 595.28; // A4
const H = 841.89;
const M = 48;
const BOTTOM = 56;
const NAVY = rgb(0.106, 0.165, 0.369);
const ORANGE = rgb(0.651, 0.294, 0.071);
const LINE = rgb(0.949, 0.541, 0.18);
const INK = rgb(0.122, 0.149, 0.251);
const GREY = rgb(0.357, 0.384, 0.451);

/** The built-in PDF fonts only cover Western letters: swap the rest for the closest one. */
function plain(value: string): string {
  return value
    .replace(/[ɛ]/g, "e").replace(/[Ɛ]/g, "E").replace(/[ɔ]/g, "o").replace(/[Ɔ]/g, "O").replace(/[ŋ]/g, "n").replace(/[Ŋ]/g, "N")
    .replace(/[\u00a0\u202f\t]/g, " ")
    .replace(/[^\n\x20-\x7e\u00a1-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026]/g, (c) => {
      const base = c.normalize("NFKD").replace(/[^\x20-\x7e]/g, "");
      return base || "?";
    });
}

/** A copy of one agreement or letter, with the signatures it has so far. */
export async function createStaffDocumentPdf(doc: StaffDocument): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(doc.title);
  pdf.setAuthor("TransVista Africa Ltd");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const letter = doc.kind === "letter";
  let page: PDFPage = pdf.addPage([W, H]);
  let y = H - M;

  const room = (height: number) => {
    if (y - height < BOTTOM) {
      page = pdf.addPage([W, H]);
      y = H - M;
    }
  };

  /** Draws text with **bold** parts, wrapped to the width. */
  const text = (value: string, o: { size?: number; font?: PDFFont; color?: typeof INK; x?: number; width?: number; after?: number; keep?: number } = {}) => {
    const { size = letter ? 11 : 9.5, color = INK, x = M, after = 4, keep = 0 } = o;
    const width = o.width ?? W - M - x;
    const lead = size * (letter ? 1.55 : 1.38);
    room(lead + keep);
    for (const paragraph of plain(value).split("\n")) {
      const words = paragraph.split("**").flatMap((part, i) =>
        part.split(/(?<= )/).filter(Boolean).map((word) => ({ word, font: o.font ?? (i % 2 ? bold : regular) })),
      );
      let line: typeof words = [];
      let used = 0;
      const flush = () => {
        room(lead);
        let cx = x;
        for (const item of line) {
          page.drawText(item.word, { x: cx, y: y - size, size, font: item.font, color });
          cx += item.font.widthOfTextAtSize(item.word, size);
        }
        y -= lead;
        line = [];
        used = 0;
      };
      for (const item of words) {
        const w = item.font.widthOfTextAtSize(item.word.trimEnd(), size);
        if (used + w > width && line.length) flush();
        line.push(item);
        used += item.font.widthOfTextAtSize(item.word, size);
      }
      flush();
    }
    y -= after;
  };

  const signature = async (data: string | null, x: number, top: number, maxW: number, maxH: number) => {
    if (!data) return;
    const image = await pdf.embedPng(data);
    const scale = Math.min(maxW / image.width, maxH / image.height);
    page.drawImage(image, { x, y: top - image.height * scale, width: image.width * scale, height: image.height * scale });
  };

  // Heading
  page.drawText("TransVista", { x: M, y: y - 16, size: 17, font: bold, color: NAVY });
  page.drawText("AFRICA", { x: M, y: y - 27, size: 7, font: bold, color: ORANGE });
  const right = letter ? "info@transvistaafrica.com" : plain(doc.role_title);
  page.drawText(right, { x: W - M - regular.widthOfTextAtSize(right, 8.5), y: y - 16, size: 8.5, font: regular, color: GREY });
  y -= 36;
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1.5, color: LINE });
  y -= 16;
  if (!letter) text(doc.title, { size: 17, font: bold, color: NAVY, after: 6 });

  for (const block of doc.body) {
    if (block.t === "h1") { y -= 10; text(block.x, { size: 14, font: bold, color: NAVY, keep: 40, after: 4 }); }
    else if (block.t === "h2") { y -= 5; text(block.x, { size: letter ? 17 : 10.5, font: bold, color: NAVY, keep: 26, after: letter ? 10 : 2 }); }
    else if (block.t === "h3") { y -= 3; text(block.x, { size: 9.8, font: bold, color: ORANGE, keep: 24, after: 2 }); }
    else if (block.t === "p") text(block.x, { after: letter ? 9 : 4 });
    else if (block.t === "ul") {
      for (const item of block.i) {
        room(14);
        page.drawText("\u2022", { x: M + 6, y: y - 9.5, size: 9.5, font: regular, color: INK });
        text(item, { x: M + 18, after: 1 });
      }
      y -= 4;
    } else if (block.t === "ip") {
      const rows = doc.signer_schedule;
      if (!rows) text(`(To be completed when signing.)\nIf none: ${block.none}`, { color: GREY });
      else if (rows.length === 0) text(`**None.** ${block.none}`);
      else rows.forEach((row, i) => text(`**${i + 1}. ${row.description}**\nCreated: ${row.period}. Owner: ${row.owner}. Intended company use: ${row.use}.`));
    }
  }

  if (letter) {
    room(110);
    await signature(doc.company_signature, M, y - 4, 170, 50);
    y -= 58;
    page.drawLine({ start: { x: M, y }, end: { x: M + 190, y }, thickness: 0.7, color: INK });
    y -= 6;
    text(`**${doc.company_name ?? ""}**\n${doc.company_position ?? ""}, TransVista Africa Ltd${doc.company_signed_at ? `\nSigned electronically on ${formatSignedAt(doc.company_signed_at)}` : ""}`);
  } else {
    const boxH = 158;
    room(boxH + 34);
    y -= 8;
    text("SIGNATURES", { size: 10.5, font: bold, color: NAVY, after: 4 });
    const gap = 9;
    const boxW = (W - 2 * M - 2 * gap) / 3;
    const top = y;
    const boxes = [
      { heading: "For TransVista Africa Ltd", name: doc.company_name, sub: doc.company_position, image: doc.company_signature, at: doc.company_signed_at },
      { heading: doc.party_label, name: doc.signer_name, sub: doc.role_title, image: doc.signer_signature, at: doc.signed_at },
      { heading: "Witness", name: doc.witness_name, sub: doc.witness_contact, image: doc.witness_signature, at: doc.witnessed_at },
    ];
    for (const [i, box] of boxes.entries()) {
      const x = M + i * (boxW + gap);
      page.drawRectangle({ x, y: top - boxH, width: boxW, height: boxH, borderColor: rgb(0.86, 0.83, 0.77), borderWidth: 0.8 });
      y = top - 7;
      const inner = { x: x + 8, width: boxW - 16 };
      text(box.heading, { ...inner, size: 9, font: bold, color: ORANGE, after: 3 });
      if (box.at) {
        text(box.name ?? "", { ...inner, size: 9, font: bold, after: 1 });
        text(box.sub ?? "", { ...inner, size: 8, color: GREY, after: 0 });
        await signature(box.image, x + 8, top - 68, boxW - 16, 46);
        y = top - boxH + 32;
        text(`Signed electronically\n${formatSignedAt(box.at)}`, { ...inner, size: 7.2, color: GREY, after: 0 });
      } else text("Not signed yet", { ...inner, size: 8.5, color: GREY });
    }
    y = top - boxH - 10;
    if (doc.signer_consent) text(`${doc.signer_name} confirmed before signing: “${doc.signer_consent}”`, { size: 8, color: GREY });
  }

  // The code identifies the exact text that was signed.
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    p.drawText(`Document code ${doc.body_hash.slice(0, 16)}`, { x: M, y: 30, size: 7, font: regular, color: GREY });
    const label = `Page ${i + 1} of ${pages.length}`;
    p.drawText(label, { x: W - M - regular.widthOfTextAtSize(label, 7), y: 30, size: 7, font: regular, color: GREY });
  });
  return pdf.save();
}
