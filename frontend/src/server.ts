import { handleDocuments } from "./lib/documents.server";
import { handleActivity } from "./lib/activity.server";
import { safeAuthDestination } from "./lib/auth-destination";
import { discoveryResponse, secureResponse } from "./lib/public-site.server";
import { handleStudio } from "./lib/studio.server";
import { handleDesign } from "./lib/design.server";
import "./lib/error-capture";
import { handleLeads } from "./lib/leads.server";
import { retiredWorkspaceApi } from "./lib/retired-workspace-api";
import { handleSubscriptions, startSubscriptionWorker } from "./lib/subscriptions.server";
import { handleMeetings } from "./lib/meetings.server";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { handleIntake } from "./lib/intake-api.server";
import { authContext, handleAuth, identity } from "./lib/auth.server";
import { handleSpace } from "./lib/space.server";
import { handleFounder } from "./lib/founder.server";
import { handleBilling } from "./lib/billing.server";
import { handleProjectFiles } from "./lib/project-files.server";
import { handleInbox } from "./lib/inbox.server";
import { handleNotifications, startProjectNotificationWorker } from "./lib/notifications.server";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
const application = {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      // Vercel functions can suspend between requests, so persistent timers belong on a Node host.
      if (process.env["VERCEL"] !== "1") {
        startSubscriptionWorker();
        startProjectNotificationWorker();
      }
      const path = new URL(request.url).pathname;
      if ((path === "/robots.txt" || path === "/sitemap.xml") && request.method === "GET") return await discoveryResponse(path);
      const configuredOrigin = process.env["NORTHFIELD_APP_ORIGIN"];
      if (request.method === "GET" && ["/login", "/register"].includes(path) && configuredOrigin) {
        const current = new URL(request.url);
        const canonical = new URL(configuredOrigin);
        const loopback = ["localhost", "127.0.0.1", "[::1]"];
        if (loopback.includes(current.hostname) && loopback.includes(canonical.hostname) && current.port === canonical.port && current.origin !== canonical.origin) {
          return Response.redirect(new URL(path + current.search, canonical.origin), 303);
        }
      }
      if (path === "/api/meetings") return await handleMeetings(request);
      if (path === "/api/subscriptions") return await handleSubscriptions(request);
      const retired = retiredWorkspaceApi(path);
      if (retired) return retired;
      if (path === "/api/studio") return await handleStudio(request);
      if (path === "/api/design") return await handleDesign(request);
      if (path === "/api/leads") return await handleLeads(request);
      if (path === "/api/space") return await handleSpace(request);
      if (path === "/api/documents") return await handleDocuments(request);
      if (path === "/api/activity") return await handleActivity(request);
      if (path === "/api/founder") return await handleFounder(request);
      if (path === "/api/project-files") return await handleProjectFiles(request);
      if (path === "/api/inbox") return await handleInbox(request);
      if (path === "/api/notifications" || path === "/api/notifications/webhook") return await handleNotifications(request);
      if (path === "/api/billing" || path === "/api/catalog") return await handleBilling(request);
      if (path.startsWith("/api/auth/")) return await handleAuth(request);
      if (/^\/(space|console)(\/|$)/.test(path)) {
        try {
          const context = authContext(request);
          const user = await identity(context);
          const founder = path.startsWith("/console");
          if (!user || (founder && (!user.founder || (!user.mfa && !user.localMfaBypass)))) {
            const intended = safeAuthDestination(new URL(request.url).pathname + new URL(request.url).search);
            context.headers.set("Location", (founder && user?.founder ? "/login?mfa=1" : "/login") + (intended ? (founder && user?.founder ? "&" : "?") + "next=" + encodeURIComponent(intended) : ""));
            return new Response(null, { status: 303, headers: context.headers });
          }
          const handler = await getServerEntry();
          const response = await handler.fetch(request, env, ctx);
          const headers = new Headers(response.headers);
          context.headers.forEach((value, key) => { if (key !== "set-cookie") headers.set(key, value); });
          for (const cookie of context.headers.getSetCookie()) headers.append("Set-Cookie", cookie);
          return new Response(response.body, { status: response.status, headers });
        } catch {
          return new Response(null, { status: 303, headers: { Location: "/login", "Cache-Control": "no-store" } });
        }
      }
      if (path === "/api/intake") return await handleIntake(request);
      if (path === "/api/health" && request.method === "GET") {
        return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
      }
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    return secureResponse(request, await application.fetch(request, env, ctx));
  },
};
