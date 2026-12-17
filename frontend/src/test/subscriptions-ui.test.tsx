import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Subscriptions } from "../components/app/Subscriptions";
vi.mock("@tanstack/react-router", () => ({ Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a> }));
const row = { id: "4c2be76b-a939-4d9f-b315-3a37705bbf8d", organization_id: "org", plan_name: "Starter", plan_id: "starter", amount_paise: 49900, interval_months: 1, policy_version: "care-v1", terms: "Manual renewal. No automatic debit. Seven-day grace period.", grace_days: 7, revision: 1, status: "pending", accepted_at: null, period_end: null, period_start: null, cancel_at_period_end: false, invoices: [], history: [] };
const data = { rows: [row], organizations: [{ id: "org", name: "Client business" }], plans: [{ id: "starter", name: "Starter", monthly_paise: 49900, yearly_paise: 499000, setup_paise: 299900, description: "Existing Starter care scope", features: ["One minor update per month"], capabilities: {care_updates:true,care_priority:false}, intervals: [1,12], version: "care-v1", revision: 1, terms: row.terms }], job: null };
const reply = (body: object, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it("requires owner consent and review, preserves the checkbox on refresh and keeps failed review details", async () => {
 const fetcher = vi.fn((_url: string, init?: RequestInit) => reply(init?.method === "POST" ? { message: "This plan changed" } : data, init?.method === "POST" ? 409 : 200)); vi.stubGlobal("fetch", fetcher);
 render(<Subscriptions organization="org" />); const checkbox = (await screen.findAllByRole("checkbox"))[0]!; fireEvent.click(checkbox);
 fireEvent.click(screen.getByRole("button", { name: "Refresh plans" })); await waitFor(() => expect(screen.getByRole("button", { name: "Refresh plans" })).toBeEnabled()); expect(checkbox).toBeChecked(); expect(screen.getAllByRole("checkbox")[0]).toBe(checkbox);
 fireEvent.submit(checkbox.closest("form")!); expect(fetcher.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(0);
 fireEvent.click(screen.getByRole("button", { name: "Confirm and save" })); await screen.findByText("This plan changed"); expect(screen.getByText("Review before confirming")).toBeTruthy();
});
it("founder offers show existing monthly/yearly rates without changing theme markup", async () => {
 vi.stubGlobal("fetch", vi.fn(() => reply({ ...data, rows: [] }))); render(<Subscriptions founder />); fireEvent.change(await screen.findByLabelText("Billing period"), { target: { value: "12" } }); expect(screen.getByText("₹4,990.00")).toBeTruthy();
});
