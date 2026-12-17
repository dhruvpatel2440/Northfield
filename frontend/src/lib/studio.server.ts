import { publicProductSchema, type PublicProduct } from "./template-products";
import { z } from "zod";
import { authContext, identity } from "./auth.server";
import { founderClient } from "./local-founder.server";
import {
  studioAction,
  portfolioContent,
  type PublicCaseStudy,
} from "./studio-contract";

export async function publicMarket(): Promise<PublicProduct[]> {
  const endpoint = process.env["SUPABASE_URL"],
    key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!endpoint || !key) {
    const { products } = await import("./mock/data");
    return products.map((product) => ({
      ...product,
      description: product.description,
      category: product.category,
      collection_slug:
        product.category === "Café" ? "cafe" : product.category.toLowerCase(),
      thumbnail: "",
      previews: [],
      motif: product.motif,
      count: product.count,
      dimensions: product.dimensions,
      canva: product.canva,
      palette: product.palette,
      created_at: "1970-01-01T00:00:00Z",
      added_order: product.addedOrder,
      slug: product.slug,
      title: product.name,
      price_paise: product.priceInr * 100,
      sale_enabled: false,
      license_version: "",
      terms: "",
    }));
  }
  if (new URL(endpoint).protocol !== "https:")
    throw new Error("Public catalogue is unavailable.");
  const response = await fetch(
    new URL("/rest/v1/rpc/billing_catalog", endpoint),
    {
      method: "POST",
      headers: {
        apikey: key,
        "Content-Type": "application/json",
        ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
      },
      body: "{}",
      signal: AbortSignal.timeout(6000),
      redirect: "error",
    },
  );
  if (!response.ok)
    throw new Error(
      "Published templates are temporarily unavailable. Please retry.",
    );
  return z.array(publicProductSchema).parse(await response.json());
}

export async function publicPortfolio(): Promise<PublicCaseStudy[]> {
  const endpoint = process.env["SUPABASE_URL"],
    key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!endpoint || !key) {
    const { caseStudies } = await import("./mock/data");
    return caseStudies;
  }
  if (new URL(endpoint).protocol !== "https:")
    throw new Error("Public content is unavailable.");
  const response = await fetch(
    new URL("/rest/v1/rpc/studio_catalog", endpoint),
    {
      method: "POST",
      headers: {
        apikey: key,
        "Content-Type": "application/json",
        ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
      },
      body: "{}",
      signal: AbortSignal.timeout(6000),
      redirect: "error",
    },
  );
  if (!response.ok)
    throw new Error("Published work is temporarily unavailable. Please retry.");
  return z.array(portfolioContent).parse(await response.json());
}

export async function handleStudio(request: Request) {
  const fallback = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  try {
    const context = authContext(request),
      user = await identity(context);
    const reply = (value: object, status = 200) =>
      Response.json(value, { status, headers: context.headers });
    if (!user) return reply({ message: "Please sign in again." }, 401);
    const url = new URL(request.url);
    if (url.pathname === "/api/site-metrics" && request.method === "GET") {
      const organization = z.uuid().parse(url.searchParams.get("organization"));
      const { data, error } = await context.client.rpc("site_metrics", {
        p_org: organization,
      });
      if (error) throw error;
      const result = z.object({ status: z.string() }).passthrough().parse(data);
      return result.status === "ok"
        ? reply(result)
        : reply(
            { message: "Website analytics are unavailable for this account." },
            403,
          );
    }
    if (!user.founder || (!user.mfa && !user.localMfaBypass))
      return reply({ message: "Founder verification is required." }, 403);
    const client = founderClient(request, user, context.client);
    if (request.method === "GET") {
      const { data, error } = await client.rpc("studio_workspace");
      if (error) throw error;
      const result = z.object({ status: z.string() }).passthrough().parse(data);
      return result.status === "ok"
        ? reply(result)
        : reply({ message: "Founder verification is required." }, 403);
    }
    if (request.method !== "POST")
      return reply({ message: "Use GET or POST." }, 405);
    if (
      request.headers.get("origin") !==
        (process.env["NORTHFIELD_APP_ORIGIN"] ?? url.origin) ||
      request.headers.get("sec-fetch-site") === "cross-site"
    )
      return reply({ message: "Open Console directly." }, 403);
    if (
      request.headers.get("content-type")?.split(";")[0]?.trim() !==
      "application/json"
    )
      return reply({ message: "Send JSON." }, 415);
    const reader = request.body?.getReader();
    if (!reader) return reply({ message: "Missing details." }, 400);
    let size = 0;
    const parts: Uint8Array[] = [];
    try {
      for (;;) {
        const next = await reader.read();
        if (next.done) break;
        size += next.value.byteLength;
        if (size > 24000)
          return reply({ message: "Details are too long." }, 413);
        parts.push(next.value);
      }
    } finally {
      await reader.cancel();
      reader.releaseLock();
    }
    const { action, requestKey, revision, ...body } = studioAction.parse(
      JSON.parse(await new Blob(parts as BlobPart[]).text()),
    );
    const { data, error } = await client.rpc("studio_action", {
      p_action: action,
      p_revision: revision,
      p_body: body,
      p_request_key: requestKey,
    });
    if (error) throw error;
    const result = z.object({ status: z.string() }).passthrough().parse(data);
    if (result.status === "saved") return reply(result);
    return reply(
      {
        message:
          result.status === "stale"
            ? "This record changed. Your draft is preserved. Refresh and review the latest values."
            : result.status === "conflict"
              ? "The retry details changed. Review before continuing."
              : result.status === "denied"
                ? "Founder verification is required."
                : "Check the content, rights, measurement range and organisation.",
      },
      result.status === "denied"
        ? 403
        : ["stale", "conflict"].includes(result.status)
          ? 409
          : 400,
    );
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof z.ZodError || error instanceof SyntaxError
            ? "Check the form details and publishing permission."
            : "Studio operations are unavailable. Please retry after database setup is verified.",
      },
      {
        status:
          error instanceof z.ZodError || error instanceof SyntaxError
            ? 400
            : 503,
        headers: fallback,
      },
    );
  }
}
