export function safeAuthDestination(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (value.startsWith("/space?")) {
    const url = new URL(value, "https://northfield.invalid");
    if (
      url.hash ||
      [...url.searchParams.keys()].some(
        (key, index, keys) =>
          !["tab", "action", "service", "plan", "order", "stage", "period"].includes(
            key,
          ) || keys.indexOf(key) !== index,
      )
    )
      return null;
    const input = Object.fromEntries(url.searchParams);
    const parsed = workspaceAction(input);
    if (
      Object.keys(input).some(
        (key) => key !== "tab" && Reflect.get(parsed, key) !== input[key],
      )
    )
      return null;
    if (
      !parsed.action ||
      Object.entries(parsed).some(
        ([key, item]) => input[key] !== undefined && input[key] !== item,
      )
    )
      return null;
    const allowed =
      parsed.action === "brief"
        ? ["tab", "action", "service", "plan"]
        : parsed.action === "checkout"
          ? ["tab", "action", "order", "stage"]
          : parsed.action === "subscribe" ? ["tab","action","plan","period"] : ["tab", "action"];
    if (Object.keys(input).some((key) => !allowed.includes(key))) return null;
    return url.pathname + url.search;
  }
  if (["/cart", "/start", "/book"].includes(value)) return value;
  return /^\/checkout(?:\/reference|\/status)?\?order=[0-9a-f-]{36}$/i.test(
    value,
  )
    ? value
    : null;
}

export type ActionContext = {
  action?: "brief" | "booking" | "cart" | "checkout" | "subscribe";
  service?: "web" | "design" | "both";
  plan?: string;
  period?: "monthly" | "yearly";
  order?: string;
  stage?: "payment" | "reference" | "status";
};
export function workspaceAction(input: Record<string, unknown>): ActionContext {
  const action = input["action"],
    tab = input["tab"];
  if (action === "brief" && tab === "projects")
    return {
      action,
      ...(typeof input["service"] === "string" &&
      ["web", "design", "both"].includes(input["service"])
        ? { service: input["service"] as "web" | "design" | "both" }
        : {}),
      ...(typeof input["plan"] === "string" &&
      ["starter", "growth", "premium"].includes(input["plan"])
        ? { plan: input["plan"] }
        : {}),
    };
  if (action === "booking" && tab === "meetings") return { action };
  if (action === "cart" && tab === "orders") return { action };
  if(action === "subscribe" && tab === "subscription" && typeof input["plan"] === "string" && /^[a-z0-9-]{2,80}$/.test(input["plan"])) return {action,plan:input["plan"],...(input["period"] === "monthly" || input["period"] === "yearly" ? {period:input["period"]} : {})};
  if (
    action === "checkout" &&
    ["orders", "billing", "subscription"].includes(String(tab)) &&
    typeof input["order"] === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      input["order"],
    )
  )
    return {
      action,
      order: input["order"],
      stage:
        input["stage"] === "reference" || input["stage"] === "status"
          ? input["stage"]
          : "payment",
    };
  return {};
}
