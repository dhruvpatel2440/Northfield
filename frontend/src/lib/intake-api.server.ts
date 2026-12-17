import { authContext, identity } from "./auth.server";
import { createHmac, randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { z } from "zod";
import { intakeSchema, studioDate } from "./intake-contract";
import { storeIntake } from "./intake-database.server";

const BODY_LIMIT = 16_384;
const localSecret = randomBytes(32).toString("hex");
const resultSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("denied") }),
  z.object({ status: z.literal("paused") }),
  z.object({ status: z.literal("accepted"), id: z.uuid() }),
  z.object({ status: z.literal("conflict") }),
  z.object({ status: z.literal("throttled") }),
]);

function respond(status: number, body: object, extra?: Record<string, string>) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...extra } });
}

async function readBody(request: Request): Promise<string | undefined> {
  if (!request.body || Number(request.headers.get("content-length")) > BODY_LIMIT) return;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let data = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return data + decoder.decode();
      size += value.byteLength;
      if (size > BODY_LIMIT) return;
      data += decoder.decode(value, { stream: true });
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function handleIntake(request: Request) {
  const requestId = crypto.randomUUID();
  const error = (status: number, message: string, headers?: Record<string, string>) => respond(status, { message, requestId }, headers);
  if (request.method !== "POST") return error(405, "Use POST to submit a request.", { Allow: "POST" });
  const url = new URL(request.url);
  const local = process.env["NORTHFIELD_LOCAL_INTAKE"] === "1" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  const origin = local ? url.origin : process.env["NORTHFIELD_APP_ORIGIN"];
  const secret = local ? localSecret : process.env["NORTHFIELD_RATE_SECRET"];
  if (!origin || !secret || secret.length < 32) return error(503, "Request submissions are currently unavailable.");
  if (request.headers.get("origin") !== origin || request.headers.get("sec-fetch-site") === "cross-site") {
    return error(403, "Open the Northfield form directly and try again.");
  }
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
    return error(415, "Send the request as JSON.");
  }
  let json: unknown;
  try {
    const body = await readBody(request);
    if (body === undefined) return error(413, "The request is too large.");
    json = JSON.parse(body);
  } catch {
    return error(400, "The request could not be read.");
  }

  let user;
  try { user = await identity(authContext(request)); }
  catch { return error(503, "Account verification is temporarily unavailable."); }
  if (!user) return error(401, "Sign in and verify your email before submitting this form.");
  const parsed = intakeSchema.safeParse(json);
  if (!parsed.success) return error(400, "Check the form details and try again.");
  if (parsed.data.accountId !== user.id || !user.email) return error(403, "Your account changed. Refresh the form before submitting.");
  const { kind, requestKey } = parsed.data;
  const payload = { ...parsed.data.payload, email: user.email!.trim().toLowerCase() };
  if (kind === "booking") {
    const booking = parsed.data.payload;
    const preferredAt = Date.parse(`${booking.date}T${booking.slot}:00+05:30`);
    if (booking.date < studioDate() || preferredAt <= Date.now() || new Date(`${booking.date}T00:00:00Z`).getUTCDay() === 0) {
      return error(400, "Choose an upcoming time on a day the studio is open.");
    }
  }

  const ipHeader = process.env["NORTHFIELD_TRUSTED_IP_HEADER"];
  const ip = ipHeader && !local ? request.headers.get(ipHeader)?.trim() : undefined;
  const fingerprint = (type: string, value: string) => createHmac("sha256", secret).update(`${type}:${value}`).digest("hex");
  try {
    const result = resultSchema.parse(await storeIntake({
      p_actor: user.id,
      p_request_key: requestKey,
      p_kind: kind,
      p_payload: payload,
      p_contact: fingerprint("account", user.id),
      p_network: ip && isIP(ip) ? fingerprint("network", ip) : null,
    }));
    if (result.status === "denied") return error(403, "This request is unavailable for your account.");
    if (result.status === "accepted") return respond(200, { id: result.id, status: kind === "booking" ? "pending" : "received" });
    if (result.status === "paused") return error(409, "The studio is not accepting new project briefs right now. Your draft is preserved; please contact the studio or try again later.");
    if (result.status === "conflict") return error(409, "This request key has already been used for different details.");
    return error(429, "Too many requests. Please wait and try again.", { "Retry-After": "600" });
  } catch {
    console.error(JSON.stringify({ event: "intake_failed", requestId }));
    return error(503, "We couldn’t save your request right now. Please retry.");
  }
}
