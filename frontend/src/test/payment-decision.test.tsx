import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PaymentDecision } from "@/components/app/PaymentDecision";
import { billingAction, type Invoice } from "@/lib/billing-contract";

vi.mock("@/components/site/Content", () => ({ primaryAction: "", secondaryAction: "" }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function setup(reference: string | null = "123456789012", expired = false) {
  const invoice = { id: crypto.randomUUID(), status: "submitted", amount_paise: 199900,
    merchant: { vpa: "studio@bank" }, expires_at: expired ? "2020-01-01" : "2099-01-01" } as Invoice;
  const refresh = vi.fn();
  const send = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => Response.json({ id: invoice.id }));
  vi.stubGlobal("fetch", send);
  render(<PaymentDecision invoice={invoice} refresh={refresh} attempts={[{ id: "a", invoice_id: invoice.id,
    proof_id: "proof", reference, status: "submitted", reason: "", created_at: "2024-02-04T22:00:00Z" }]} />);
  return { send, refresh, body: () => billingAction.parse(JSON.parse(String(send.mock.calls[0]![1].body))) };
}

it("uses corrected bank details and saves only on Approve", async () => {
  const { send, refresh, body } = setup();
  expect(screen.getByLabelText("Bank credit date")).toHaveValue("2024-02-05");
  fireEvent.change(screen.getByLabelText(/Bank reference/), { target: { value: "REAL-12345" } });
  fireEvent.change(screen.getByLabelText("Bank credit date"), { target: { value: "2024-02-04" } });
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Approve"));
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  expect(body()).toMatchObject({ action: "verify", credit_id: "REAL-12345", credited_at: "2024-02-04",
    bank_confirmed: true, late_confirmed: false, recipient_vpa: "studio@bank", amount_paise: 199900 });
});

it("blocks screenshot-only approval and requires a rejection reason", async () => {
  const { send, refresh, body } = setup(null);
  expect(screen.getByText("Approve")).toBeDisabled();
  vi.spyOn(window, "prompt").mockReturnValueOnce(null).mockReturnValueOnce("No matching credit");
  fireEvent.click(screen.getByText("Reject"));
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Reject"));
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  expect(body()).toMatchObject({ action: "reject", reason: "No matching credit" });
});

it("requires a deliberate late exception", () => {
  const { send } = setup("123456789012", true);
  vi.spyOn(window, "prompt").mockReturnValue(null);
  fireEvent.click(screen.getByText("Approve"));
  expect(send).not.toHaveBeenCalled();
});

