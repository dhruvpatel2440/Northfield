// @vitest-environment node
import { expect, test } from "vitest";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { invoiceUpiIntent, paymentOpen } from "../lib/payment-contract";
import type { Invoice } from "../lib/billing-contract";
test("real QR decodes to the frozen invoice's exact INR amount, recipient and invoice number", () => {
  const invoice = { number: "NF-00012345", amount_paise: 13050, merchant: { vpa: "local@bank", recipient: "Synthetic Studio" } } as Invoice;
  const payload = invoiceUpiIntent(invoice), code = QRCode.create(payload, { errorCorrectionLevel: "M" });
  const scale = 5, margin = 4, size = (code.modules.size + margin * 2) * scale, data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const row = Math.floor(y / scale) - margin, col = Math.floor(x / scale) - margin;
    const black = row >= 0 && col >= 0 && row < code.modules.size && col < code.modules.size && code.modules.get(row, col);
    const position = (y * size + x) * 4; data[position] = data[position + 1] = data[position + 2] = black ? 0 : 255; data[position + 3] = 255;
  }
  const decoded = jsQR(data, size, size); expect(decoded?.data).toBe(payload);
  const intent = new URL(decoded!.data); expect(intent.protocol).toBe("upi:"); expect(Object.fromEntries(intent.searchParams)).toEqual({ pa: "local@bank", pn: "Synthetic Studio", am: "130.50", cu: "INR", tr: "NF-00012345" });
});
test("expiry and terminal states close payment instructions independently of refresh", () => {
  const invoice = { payment_enabled: true, status: "pending", overdue: false, expires_at: "2026-12-16T12:00:00Z" } as Invoice;
  expect(paymentOpen(invoice, Date.parse("2026-12-16T11:59:59Z"))).toBe(true);
  expect(paymentOpen(invoice, Date.parse(invoice.expires_at))).toBe(false);
  expect(paymentOpen({ ...invoice, status: "verified" }, 0)).toBe(false);
});
