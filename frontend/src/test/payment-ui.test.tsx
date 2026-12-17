import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ qr: vi.fn().mockResolvedValue("data:image/png;base64,AAAA") }));
vi.mock("qrcode", () => ({ toDataURL: mock.qr }));
import { EvidenceForm, PaymentInstructions } from "../components/app/Billing";
import { WorkspaceCheckoutLink, CheckoutBillingDetails } from "../components/app/PaymentWidgets";
import { safeAuthDestination } from "../lib/auth-destination";
import type { Invoice } from "../lib/billing-contract";
vi.mock("@tanstack/react-router", () => ({ Link: ({ children, to, search, ...props }: { children: React.ReactNode; to: string; search?: Record<string, string> }) => <a href={to + (search ? "?" + new URLSearchParams(search) : "")} {...props}>{children}</a> }));
const invoice: Invoice = { id: "11111111-1111-4111-8111-111111111111", number: "NF-00000001", kind: "market", buyer_id: "22222222-2222-4222-8222-222222222222", organization_id: null, amount_paise: 13050, refunded_paise: 0, status: "pending", overdue: false, payment_enabled: true, created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 60000).toISOString(), lines: [], merchant: { vpa: "local@bank", recipient: "Synthetic studio", qr_url: "", intent_enabled: true } };
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
it("renders a locally generated invoice QR and the matching app intent", async () => {
  render(<PaymentInstructions invoice={invoice} />);
  await screen.findByAltText(/Amount-specific UPI QR/);
  expect(mock.qr).toHaveBeenCalledWith(expect.stringContaining("am=130.50"), expect.any(Object));
  expect(screen.getByRole("link", { name: "Open UPI app" }).getAttribute("href")).toContain("tr=NF-00000001");
});
it("closes instructions on the running expiry clock without a refresh or remount", () => {
  vi.useFakeTimers(); vi.setSystemTime(new Date(Date.parse(invoice.expires_at) - 2000));
  render(<PaymentInstructions invoice={invoice} />);
  expect(screen.getByRole("link", { name: "Open UPI app" })).toBeInTheDocument();
  act(() => { vi.advanceTimersByTime(3000); });
  expect(screen.queryByAltText(/Amount-specific UPI QR/)).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Open UPI app" })).not.toBeInTheDocument();
  expect(screen.getByText(/A saved QR can still transfer/)).toBeInTheDocument();
});
it("keeps selected screenshot and reference while invoice records refresh", () => {
  const view = render(<EvidenceForm invoice={invoice} refresh={vi.fn()} />);
  const input = screen.getByLabelText("Bank reference / UTR"); fireEvent.change(input, { target: { value: "LOCALREFERENCE" } });
  const file = new File([new Uint8Array([137,80,78,71,13,10,26,10])], "local.png", { type: "image/png" });
  fireEvent.change(screen.getByLabelText("Payment screenshot · optional"), { target: { files: [file] } });
  view.rerender(<EvidenceForm invoice={{ ...invoice }} refresh={vi.fn()} />);
  expect(input).toHaveValue("LOCALREFERENCE"); expect((screen.getByLabelText("Payment screenshot · optional") as HTMLInputElement).files?.[0]).toBe(file);
  expect(screen.getByRole("button", { name: "Upload private screenshot" })).toBeEnabled();
});
it("uses same-origin workspace checkout with opener isolation and an explicit same-tab fallback", () => {
  render(<WorkspaceCheckoutLink invoice={invoice.id} temporaryTab />);
  const link = screen.getByRole("link", { name: "Open secure checkout in a new tab" });
  expect(link).toHaveAttribute("target", "_blank"); expect(link).toHaveAttribute("rel", "noopener noreferrer");
  const path = link.getAttribute("href")!;
  expect(safeAuthDestination(path)).toBe(path);
  expect(screen.getByRole("link", { name: "Open in this tab instead" })).toHaveAttribute("href", path);
});
it("prefills billing contact but keeps edited fields across ordinary rerenders", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ email: "local@example.invalid", profile: { full_name: "Synthetic Buyer", business_name: "Synthetic studio", phone: "+919999999999", city: "Surat" } })));
  const onChange = vi.fn(), view = render(<CheckoutBillingDetails onChange={onChange} />);
  await waitFor(() => expect(screen.getByLabelText("Full name")).toHaveValue("Synthetic Buyer"));
  fireEvent.change(screen.getByLabelText("Business / organisation"), { target: { value: "Unsaved business" } });
  view.rerender(<CheckoutBillingDetails onChange={onChange} />);
  expect(screen.getByLabelText("Business / organisation")).toHaveValue("Unsaved business");
  expect(sessionStorage.getItem("billing-details")).toBeNull();
});
