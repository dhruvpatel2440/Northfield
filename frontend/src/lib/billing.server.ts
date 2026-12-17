import { createClient } from "@supabase/supabase-js";
import { handlePaymentProof } from "./payment-proof.server";
import { detectProjectFile } from "./project-files-contract";
import { z } from "zod";
import { authContext, identity } from "./auth.server";
import { billingAction } from "./billing-contract";
import { founderClient } from "./local-founder.server";
export async function handleBilling(request: Request) {
  if (new URL(request.url).searchParams.has("proof")) return handlePaymentProof(request);
  const fallback = {
    "Cache-Control": "private, no-store",
    Vary: "Cookie",
    "Referrer-Policy": "no-referrer",
  };
  try {
    const context = authContext(request);
    const { client, headers } = context;
    headers.set("Referrer-Policy", "no-referrer");
    const reply = (body: unknown, status = 200) =>
      Response.json(body, { status, headers });
    const url = new URL(request.url);
    if (url.pathname === "/api/catalog" && request.method === "GET") {
      const result = await client.rpc("billing_catalog");
      if (result.error) throw result.error;
      return reply({ products: result.data });
    }
    const user = await identity(context);
    if (!user)
      return reply(
        { message: "Sign in to continue. Your cart will be kept." },
        401,
      );
    const studio = founderClient(request, user, client);
    if (request.method === "GET") {
      const founder = url.searchParams.get("founder") === "1";
      if (founder && (!user.founder || (!user.mfa && !user.localMfaBypass)))
        return reply({ message: "Founder MFA is required." }, 403);
      if (url.searchParams.has("buyer")) {
        const filters=z.object({view:z.enum(["orders","library"]),q:z.string().max(100),offset:z.coerce.number().int().min(0).max(1000000)}).parse({view:url.searchParams.get("buyer"),q:url.searchParams.get("q")??"",offset:url.searchParams.get("offset")??0});
        if(founder || url.searchParams.has("organization")) return reply({message:"Personal purchases use your buyer account."},403);
        const result=await client.rpc("billing_action",{p_action:filters.view==="orders"?"list_orders":"list_library",p_invoice:null,p_org:null,p_body:{q:filters.q,offset:filters.offset,limit:12},p_request_key:null});
        if(result.error) throw result.error;
        return result.data?.status==="ok"?reply(result.data):reply({message:"Purchases unavailable for your account."},403);
      }
      if (url.searchParams.get("payments") === "1") {
        if (!founder) return reply({ message: "Founder MFA is required." }, 403);
        const filters = z.object({ q: z.string().max(100), status: z.enum(["", "pending", "submitted", "verified", "rejected", "expired", "partially_refunded", "refunded"]), kind: z.enum(["", "market", "project", "subscription"]), offset: z.coerce.number().int().min(0).max(1000000) }).parse({ q: url.searchParams.get("q") ?? "", status: url.searchParams.get("status") ?? "", kind: url.searchParams.get("kind") ?? "", offset: url.searchParams.get("offset") ?? 0 });
        const result = await studio.rpc("billing_action", { p_action: "list_payments", p_invoice: null, p_org: null, p_body: { ...filters, limit: 12 }, p_request_key: null });
        if (result.error) throw result.error;
        const data = z.object({ status: z.string() }).passthrough().parse(result.data);
        return reply(data, data.status === "ok" ? 200 : 403);
      }
      if (url.searchParams.get("products") === "1") {
        if (!founder)
          return reply({ message: "Founder MFA is required." }, 403);
        const filters = z
          .object({
            q: z.string().max(100),
            category: z.string().max(80),
            status: z.enum(["", "draft", "published", "sale", "archived"]),
            offset: z.coerce.number().int().min(0).max(1000000),
          })
          .parse({
            q: url.searchParams.get("q") ?? "",
            category: url.searchParams.get("category") ?? "",
            status: url.searchParams.get("status") ?? "",
            offset: url.searchParams.get("offset") ?? 0,
          });
        const result = await studio.rpc("billing_action", {
          p_action: "list_products",
          p_invoice: null,
          p_org: null,
          p_body: { ...filters, limit: 12 },
          p_request_key: null,
        });
        if (result.error) throw result.error;
        const payload = z
          .object({ status: z.string() })
          .passthrough()
          .parse(result.data);
        return reply(payload, payload.status === "ok" ? 200 : 403);
      }
      const asset = url.searchParams.get("asset");
      if (asset) {
        const result = await client.rpc("billing_asset", {
          p_slug: z
            .string()
            .regex(/^[a-z0-9-]{2,80}$/)
            .parse(asset),
        });
        if (result.error) throw result.error;
        if (result.data?.status === "ok") {
          try { const link=new URL(result.data.url); if(link.protocol!=="https:"||!["canva.com","www.canva.com"].includes(link.hostname)||link.username||link.password||!link.pathname.startsWith("/design/")) throw new Error("Unsafe delivery"); }
          catch {return reply({message:"The delivery link is unavailable. Contact support for this pack."},404);}
        }
        return result.data.status === "ok"
          ? reply(result.data)
          : reply(
              { message: "This pack is not available in your library." },
              404,
            );
      }
      const organization = url.searchParams.get("organization"),
        invoice = url.searchParams.get("invoice");
      if (
        (organization && !z.uuid().safeParse(organization).success) ||
        (invoice && !z.uuid().safeParse(invoice).success)
      )
        return reply(
          { message: "Choose a valid invoice or organisation." },
          400,
        );
      const result = await studio.rpc("billing_read", {
        p_founder: founder,
        p_org: organization,
        p_invoice: invoice,
      });
      if (result.error) throw result.error;
      const payload = z
        .object({ status: z.string() })
        .passthrough()
        .parse(result.data);
      return payload.status === "ok"
        ? reply(payload)
        : reply({ message: "Invoice unavailable." }, 404);
    }
    if (request.method !== "POST")
      return reply({ message: "Use GET or POST." }, 405);
    if (
      request.headers.get("origin") !==
        (process.env["NORTHFIELD_APP_ORIGIN"] ?? url.origin) ||
      request.headers.get("sec-fetch-site") === "cross-site"
    )
      return reply({ message: "Open Northfield directly." }, 403);
    if (url.searchParams.get("preview") === "1") {
      if (!user.founder || (!user.mfa && !user.localMfaBypass))
        return reply({ message: "Founder MFA is required." }, 403);
      if (
        request.headers.get("x-public-preview-confirmed") !== "true" ||
        request.headers.get("content-type") !== "application/octet-stream"
      )
        return reply(
          { message: "Confirm this image is approved for public preview." },
          400,
        );
      const reader = request.body?.getReader();
      if (!reader) return reply({ message: "Choose an image." }, 400);
      const parts: Uint8Array[] = [];
      let size = 0;
      try {
        for (;;) {
          const part = await reader.read();
          if (part.done) break;
          size += part.value.byteLength;
          if (size > 5242880)
            return reply({ message: "Use an image up to 5 MB." }, 413);
          parts.push(part.value);
        }
      } finally {
        await reader.cancel();
        reader.releaseLock();
      }
      const bytes = new Uint8Array(size);
      let position = 0;
      for (const part of parts) {
        bytes.set(part, position);
        position += part.byteLength;
      }
      const mime = detectProjectFile(
        decodeURIComponent(request.headers.get("x-file-name") ?? ""),
        bytes,
      );
      if (!mime || !["image/png", "image/jpeg", "image/webp"].includes(mime))
        return reply({ message: "Use a valid PNG, JPG or WebP image." }, 400);
      const endpoint = process.env["SUPABASE_URL"],
        key = process.env["SUPABASE_SECRET_KEY"];
      if (!endpoint || !key) throw new Error("Preview storage unavailable");
      const storage = createClient(endpoint, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      }).storage.from("northfield-template-previews");
      const uploadKey = z.uuid().parse(request.headers.get("x-preview-key"));
      const path =
        user.id +
        "/" +
        uploadKey +
        (
          {
            "image/png": ".png",
            "image/jpeg": ".jpg",
            "image/webp": ".webp",
          } as Record<string, string>
        )[mime];
      const upload = await storage.upload(path, bytes, {
        contentType: mime,
        upsert: false,
      });
      if (upload.error) {
        const previous = await storage.download(path);
        if (previous.error || !previous.data)
          return reply(
            {
              message:
                "The preview could not be uploaded. Retry the same file.",
            },
            503,
          );
        const previousBytes = new Uint8Array(await previous.data.arrayBuffer());
        if (
          previousBytes.length !== bytes.length ||
          !bytes.every((value, index) => value === previousBytes[index])
        )
          return reply(
            {
              message:
                "This upload key belongs to a different image. Select the file again.",
            },
            409,
          );
      }
      const publicUrl = storage.getPublicUrl(path).data.publicUrl;
      const audit = await studio.rpc("billing_action", {
        p_action: "record_preview",
        p_invoice: null,
        p_org: null,
        p_body: { path: publicUrl },
        p_request_key: uploadKey,
      });
      if (
        audit.error ||
        (audit.data as { status?: string })?.status !== "saved"
      ) {
        await storage.remove([path]);
        throw new Error("Preview audit failed");
      }
      return reply({ url: publicUrl });
    }
    if (
      request.headers.get("content-type")?.split(";")[0]?.trim() !==
      "application/json"
    )
      return reply({ message: "Send JSON." }, 415);
    const reader = request.body?.getReader();
    if (!reader) return reply({ message: "Missing details." }, 400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > (url.searchParams.get("cart") === "1" ? 250000 : user.founder && (user.mfa || user.localMfaBypass) ? 60000 : 20000))
          return reply({ message: "Details are too long." }, 413);
        chunks.push(part.value);
      }
    } finally {
      await reader.cancel();
      reader.releaseLock();
    }
    const { action, requestKey, ...value } = billingAction.parse(
      JSON.parse(await new Blob(chunks as BlobPart[]).text()),
    );
    if (
      !["checkout", "submit", "accept_quote"].includes(action) &&
      (!user.founder || (!user.mfa && !user.localMfaBypass))
    )
      return reply({ message: "Founder MFA is required." }, 403);
    const { invoice, organization, ...body } = value as Record<string, unknown>;
    const result = await studio.rpc("billing_action", {
      p_action: action,
      p_invoice: invoice ?? null,
      p_org: organization ?? null,
      p_body: body,
      p_request_key: requestKey,
    });
    if (result.error) throw result.error;
    const payload = z
      .object({ status: z.string() })
      .passthrough()
      .parse(result.data);
    const status = payload.status;
    if (status === "saved") return reply(payload);
    const messages: Record<string, string> = {
      license_changed: "License terms changed. Review the updated cart before confirming checkout again.",
      reference_required: "Obtain the actual bank reference before reconciling screenshot-only evidence.",
      reference_used: "This reference is already submitted for another invoice. Contact the studio for review.",
      duplicate: "This slug already exists.",
      rights:
        "Review publication, delivery, rights and buyer terms before enabling sale.",
      media: "Confirm these images are approved public previews.",
      referenced:
        "This product has history. Archive it to preserve existing records.",
      archived: "This product is archived.",
      unsupported: "Refresh the product editor to use revision-safe controls.",
      price_changed:
        "Prices changed. Review the updated cart before confirming checkout again.",
      denied: "This action is not available for your account.",
      missing: "This invoice or product is unavailable.",
      unavailable:
        "Checkout is not open for this selection yet. The studio must confirm delivery assets before accepting payment.",
      owned: "You already own a selected pack. Open My Library.",
      stale: "This record changed. Your draft is preserved. Refresh and review the current version.",
      late: "This invoice expired. Contact the studio before making or claiming a late payment.",
      mismatch:
        "The observed bank credit or refund allocation does not match the invoice.",
      credit_used: "That bank credit is already matched to another invoice.",
      conflict: "This record or request changed. Refresh before trying again.",
      throttled: "Too many new checkouts. Please wait 10 minutes.",
      invalid: "Check your details and required confirmations.",
    };
    return reply(
      { message: messages[status] ?? "Check your request." },
      status === "denied"
        ? 403
        : status === "missing"
          ? 404
          : status === "throttled"
            ? 429
            : [
                  "price_changed",
                  "license_changed",
                  "conflict",
                  "stale",
                  "credit_used",
                  "late",
                  "mismatch",
                  "owned",
                ].includes(status)
              ? 409
              : 400,
    );
  } catch (error) {
    const invalid =
      error instanceof z.ZodError ||
      error instanceof SyntaxError ||
      error instanceof URIError;
    return Response.json(
      {
        message: invalid
          ? "Check your details and required confirmations."
          : "Billing is temporarily unavailable. Retry to check the same request.",
      },
      { status: invalid ? 400 : 503, headers: fallback },
    );
  }
}
