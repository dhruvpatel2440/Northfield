// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ identity: vi.fn(), rpc: vi.fn(),upload:vi.fn(),download:vi.fn(),remove:vi.fn() }));
vi.mock("../lib/auth.server", () => ({
  identity: mocks.identity,
  authContext: () => ({
    client: { rpc: mocks.rpc },
    headers: new Headers({ "Cache-Control": "private, no-store" }),
  }),
}));
vi.mock("@supabase/supabase-js",()=>({createClient:()=>({storage:{from:()=>({upload:mocks.upload,download:mocks.download,remove:mocks.remove,getPublicUrl:(path:string)=>({data:{publicUrl:"https://storage.test/storage/v1/object/public/northfield-template-previews/"+path}})})}})}));
import { handleBilling } from "../lib/billing.server";
const content = {
  title: "New public pack",
  description: "A new editable template product.",
  category: "Retail",
  collection_slug: "retail",
  price_paise: 12300,
  thumbnail: "/media/kit/design.webp",
  previews: [],
  motif: "type",
  count: 12,
  dimensions: "A4",
  canva: "Free",
  license_version: "local-v1",
  terms: "Synthetic buyer terms",
  rights_note: "Synthetic reviewed rights",
  rights_confirmed: true,
  media_public_confirmed: true,
  delivery_url: "https://www.canva.com/design/TEST/view",
};
const post = (body: object) =>
  new Request("https://studio.test/api/billing", {
    method: "POST",
    headers: {
      origin: "https://studio.test",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://studio.test");
  mocks.identity.mockResolvedValue({
    id: crypto.randomUUID(),
    founder: true,
    mfa: true,
  });
  mocks.rpc.mockResolvedValue({
    data: { status: "saved", id: "new-pack", revision: 1 },
    error: null,
  });
});
afterEach(() => vi.unstubAllEnvs());
it("denies clients and unverified founders before product CRUD", async () => {
  for (const account of [
    { founder: false, mfa: false },
    { founder: true, mfa: false },
  ]) {
    mocks.identity.mockResolvedValue(account);
    expect(
      (
        await handleBilling(
          post({
            action: "create_product",
            slug: "new-pack",
            requestKey: crypto.randomUUID(),
            content,
          }),
        )
      ).status,
    ).toBe(403);
  }
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("passes validated product content and rejects private media and unsafe delivery", async () => {
  expect(
    (
      await handleBilling(
        post({
          action: "create_product",
          slug: "new-pack",
          requestKey: crypto.randomUUID(),
          content,
        }),
      )
    ).status,
  ).toBe(200);
  expect(mocks.rpc).toHaveBeenCalledWith(
    "billing_action",
    expect.objectContaining({
      p_action: "create_product",
      p_body: expect.objectContaining({ slug: "new-pack", content }),
    }),
  );
  for (const patch of [
    { thumbnail: "https://files.test/private/secret.webp" },
    { delivery_url: "javascript:alert(1)" },
    { delivery_url: "https://canva.com.evil.test/design/TEST" },
  ])
    expect(
      (
        await handleBilling(
          post({
            action: "create_product",
            slug: "new-pack",
            requestKey: crypto.randomUUID(),
            content: { ...content, ...patch },
          }),
        )
      ).status,
    ).toBe(400);
});
it("requires MFA for paginated private product reads", async () => {
  mocks.identity.mockResolvedValue({ founder: false, mfa: false });
  expect(
    (
      await handleBilling(
        new Request("https://studio.test/api/billing?founder=1&products=1"),
      )
    ).status,
  ).toBe(403);
  mocks.identity.mockResolvedValue({ founder: true, mfa: true });
  mocks.rpc.mockResolvedValue({
    data: { status: "ok", rows: [], total: 0, categories: [] },
    error: null,
  });
  expect(
    (
      await handleBilling(
        new Request(
          "https://studio.test/api/billing?founder=1&products=1&offset=12&status=archived",
        ),
      )
    ).status,
  ).toBe(200);
  expect(mocks.rpc).toHaveBeenCalledWith(
    "billing_action",
    expect.objectContaining({
      p_action: "list_products",
      p_body: expect.objectContaining({
        offset: 12,
        status: "archived",
        limit: 12,
      }),
    }),
  );
});
it("rejects non-image public uploads before any storage operation", async () => {
  const request = new Request(
    "https://studio.test/api/billing?founder=1&preview=1",
    {
      method: "POST",
      headers: {
        origin: "https://studio.test",
        "Content-Type": "application/octet-stream",
        "x-public-preview-confirmed": "true",
        "x-file-name": "private.pdf",
      },
      body: new TextEncoder().encode("%PDF-1.7"),
    },
  );
  expect((await handleBilling(request)).status).toBe(400);
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it("reuses a public preview upload key and validates bytes before reuse",async()=>{
 vi.stubEnv("SUPABASE_URL","https://storage.test");vi.stubEnv("SUPABASE_SECRET_KEY","synthetic-local-key");
 const key=crypto.randomUUID(),bytes=new Uint8Array([137,80,78,71,13,10,26,10]);
 mocks.upload.mockResolvedValueOnce({error:null}).mockResolvedValueOnce({error:{message:"exists"}});
 mocks.download.mockResolvedValue({data:new Blob([bytes]),error:null});
 const request=()=>new Request("https://studio.test/api/billing?founder=1&preview=1",{method:"POST",headers:{origin:"https://studio.test","Content-Type":"application/octet-stream","x-public-preview-confirmed":"true","x-file-name":"cover.png","x-preview-key":key},body:bytes});
 const first=await handleBilling(request()),second=await handleBilling(request());
 expect(first.status).toBe(200);expect(second.status).toBe(200);
 expect(await first.json()).toEqual(await second.json());
 expect(mocks.rpc).toHaveBeenCalledWith("billing_action",expect.objectContaining({p_action:"record_preview",p_request_key:key}));
});
