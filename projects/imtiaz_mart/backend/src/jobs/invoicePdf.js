import PDFDocument from "pdfkit";
import { orderNumber } from "../modules/orders/order.model.js";
import { formatMoney } from "./templates.js";

// Renders one invoice in memory. Uses PDFKit's built-in Helvetica font, which covers
// Latin text only: names in other scripts would need an embedded font file.

const LEFT = 50;
const RIGHT = 545; // A4 width 595 minus a 50 margin
const COLS = { item: LEFT, size: 300, qty: 360, unit: 400, total: 470 };
const ITEM_WIDTH = COLS.size - COLS.item - 10;
const PAGE_BOTTOM = 760;

/** @returns {Promise<Buffer>} */
export function renderInvoicePdf(order) {
  return new Promise((resolve, reject) => {
    const number = orderNumber(order._id);
    const doc = new PDFDocument({ size: "A4", margin: 50, info: { Title: `Invoice ${number}`, Author: "Scale Cart" } });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const s = order.shipping;
    const date = new Date(order.createdAt).toISOString().slice(0, 10);

    // Header
    doc.font("Helvetica-Bold").fontSize(22).text("Scale Cart", LEFT, 50);
    doc.fontSize(16).text("INVOICE", LEFT, 50, { width: RIGHT - LEFT, align: "right" });
    doc.font("Helvetica").fontSize(10)
      .text(`Invoice no: ${number}`, LEFT, 80, { width: RIGHT - LEFT, align: "right" })
      .text(`Date: ${date}`, { width: RIGHT - LEFT, align: "right" });

    // Bill to
    doc.font("Helvetica-Bold").fontSize(11).text("Bill to", LEFT, 130);
    doc.font("Helvetica").fontSize(10)
      .text(`${s.firstName} ${s.lastName}`)
      .text(s.line1)
      .text(`${s.city} ${s.postalCode}`)
      .text(s.country)
      .text(s.phone);

    // Items table
    let y = 230;
    const header = () => {
      doc.font("Helvetica-Bold").fontSize(10);
      doc.text("Item", COLS.item, y).text("Size", COLS.size, y).text("Qty", COLS.qty, y);
      doc.text("Unit", COLS.unit, y, { width: 60, align: "right" }).text("Total", COLS.total, y, { width: RIGHT - COLS.total, align: "right" });
      y += 18;
      doc.moveTo(LEFT, y - 4).lineTo(RIGHT, y - 4).strokeColor("#cccccc").stroke();
      doc.font("Helvetica");
    };
    header();

    for (const l of order.items) {
      const h = Math.max(doc.heightOfString(l.name, { width: ITEM_WIDTH }), 12) + 8;
      if (y + h > PAGE_BOTTOM) {
        doc.addPage();
        y = 50;
        header();
      }
      doc.text(l.name, COLS.item, y, { width: ITEM_WIDTH });
      doc.text(l.size, COLS.size, y).text(String(l.qty), COLS.qty, y);
      doc.text(formatMoney(l.unitPriceCents), COLS.unit, y, { width: 60, align: "right" });
      doc.text(formatMoney(l.lineTotalCents), COLS.total, y, { width: RIGHT - COLS.total, align: "right" });
      y += h;
    }

    // Totals
    if (y + 80 > PAGE_BOTTOM) {
      doc.addPage();
      y = 50;
    }
    doc.moveTo(LEFT, y).lineTo(RIGHT, y).strokeColor("#cccccc").stroke();
    y += 10;
    const total = (label, value, bold = false) => {
      doc.font(bold ? "Helvetica-Bold" : "Helvetica");
      doc.text(label, COLS.unit - 80, y, { width: 140, align: "right" });
      doc.text(value, COLS.total, y, { width: RIGHT - COLS.total, align: "right" });
      y += 16;
    };
    total("Subtotal", formatMoney(order.subtotalCents));
    total(`Shipping (${s.method})`, order.shippingCents ? formatMoney(order.shippingCents) : "Free");
    total("Total", formatMoney(order.totalCents), true);

    doc.font("Helvetica").fontSize(9).fillColor("#666666")
      .text("Payment: cash on delivery. Thank you for shopping with Scale Cart.", LEFT, y + 30, { width: RIGHT - LEFT });

    doc.end();
  });
}
