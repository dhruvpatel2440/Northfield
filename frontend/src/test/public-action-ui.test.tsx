import type { ReactNode } from "react";
import { webcrypto } from "node:crypto";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { BriefForm, IntakeEntry } from "../components/site/IntakeForms";
import { clearActionDrafts, observeActionAccount } from "../lib/action-drafts";
import { safeAuthDestination } from "../lib/auth-destination";
vi.mock("@tanstack/react-router", () => ({ Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a> }));
const accountId = "11111111-1111-4111-8111-111111111111";
const profile = {
  full_name: "Verified client",
  business_name: "Client studio",
  email: "verified@example.com",
  phone: "+919876543210",
  city: "Surat",
};
afterEach(() => {
  cleanup();
  clearActionDrafts();
  vi.unstubAllGlobals();
});
it("accepts only validated workspace actions and preserves selected plan context", () => {
  expect(
    safeAuthDestination(
      "/space?tab=projects&action=brief&service=web&plan=growth",
    ),
  ).toBe("/space?tab=projects&action=brief&service=web&plan=growth");
  for (const value of [
    "/space?tab=projects&action=brief&email=private@example.com",
    "/space?tab=orders&action=brief",
    "/space?tab=projects&action=brief&service=evil",
    "/space?tab=meetings&action=booking#secret",
    "//evil.test",
    "/space?tab=projects&action=brief&action=booking",
  ])
    expect(safeAuthDestination(value)).toBeNull();
});
it("prefills verified identity, retains only safe choices through remount and clears private memory on account switch", async () => {
  observeActionAccount(accountId);
  const mounted = render(<BriefForm accountId={accountId} profile={profile} />);
  expect(screen.getByLabelText("Email address")).toHaveValue(profile.email);
  expect(screen.getByLabelText("Email address")).toHaveAttribute("readonly");
  fireEvent.change(screen.getByLabelText("Service"), {
    target: { value: "web" },
  });
  fireEvent.change(screen.getByLabelText("What would you like to make?"), {
    target: { value: "Confidential internal project details" },
  });
  await waitFor(() =>
    expect(
      sessionStorage.getItem("northfield-action:" + accountId + ":brief"),
    ).toContain("web"),
  );
  const storage = JSON.stringify({ ...sessionStorage });
  expect(storage).not.toContain(profile.email);
  expect(storage).not.toContain(profile.phone);
  expect(storage).not.toContain("Confidential");
  mounted.unmount();
  render(<BriefForm accountId={accountId} profile={profile} />);
  expect(screen.getByLabelText("What would you like to make?")).toHaveValue(
    "Confidential internal project details",
  );
  cleanup();
  observeActionAccount("another-account");
  observeActionAccount(accountId);
  render(<BriefForm accountId={accountId} profile={profile} />);
  expect(screen.getByLabelText("What would you like to make?")).toHaveValue("");
});
it("does not submit a prefilled brief until consent and explicit submit", async () => {
  vi.stubGlobal("crypto", webcrypto);
  const fetcher = vi.fn<typeof fetch>(async () => Response.json({ id: crypto.randomUUID() }));
  vi.stubGlobal("fetch", fetcher);
  render(<BriefForm accountId={accountId} profile={profile} service="web" />);
  expect(fetcher).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("What would you like to make?"), {
    target: {
      value: "A sufficiently detailed explicit request for a client website.",
    },
  });
  fireEvent.click(screen.getByRole("checkbox"));
  await act(async () => {
    fireEvent.submit(
      screen
        .getByRole("button", { name: "Send project brief" })
        .closest("form")!,
    );
  });
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  const payload = JSON.parse(fetcher.mock.calls[0]![1]!.body as string);
  expect(payload.accountId).toBe(accountId);
});

it("retries a failed profile load without submitting intake",async()=>{
 let reads=0;
 const fetcher=vi.fn<typeof fetch>(async()=>++reads===1?Response.json({message:"Unavailable"},{status:503}):Response.json({profile,email:profile.email,verified:true}));
 vi.stubGlobal("fetch",fetcher);
 render(<IntakeEntry kind="brief" accountId={accountId} />);
 fireEvent.click(await screen.findByRole("button",{name:"Retry profile"}));
 expect(await screen.findByLabelText("Email address")).toHaveValue(profile.email);
 expect(fetcher).toHaveBeenCalledTimes(2);
});
