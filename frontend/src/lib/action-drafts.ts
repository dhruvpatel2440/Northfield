import { useEffect, useState } from "react";
import { observeCartAccount } from "./template-cart";
const drafts = new Map<string, object>();
let observedAccount: string | undefined;
const prefix = "northfield-action:";

export function clearActionDrafts() {
  drafts.clear();
  observedAccount = undefined;
  try {
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith(prefix)) sessionStorage.removeItem(key);
  } catch {
    /* Forms remain usable when storage is unavailable. */
  }
}
export function observeActionAccount(account: string) {
  if (observedAccount && observedAccount !== account) clearActionDrafts();
  observedAccount = account;
  observeCartAccount(account);
  try {
    const previous = sessionStorage.getItem(prefix + "account");
    if (previous && previous !== account) clearActionDrafts();
    sessionStorage.setItem(prefix + "account", account);
  } catch {
    /* Account remounts still clear protected controls. */
  }
}
export function useActionDraft<T extends object>(
  account: string,
  kind: "brief" | "booking",
  initial: T,
) {
  const key = prefix + account + ":" + kind;
  const [values, setValues] = useState<T>(() => {
    const retained = drafts.get(key);
    if (retained) return { ...initial, ...retained };
    try {
      const stored = JSON.parse(sessionStorage.getItem(key) ?? "{}");
      const safe = safeChoices(kind, stored);
      return { ...initial, ...safe };
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    drafts.set(key, values);
    try {
      sessionStorage.setItem(key, JSON.stringify(safeChoices(kind, values)));
    } catch {
      /* Keep the in-memory draft. */
    }
  }, [key, kind, values]);
  return [values, setValues] as const;
}
function safeChoices(
  kind: "brief" | "booking",
  value: object,
): Record<string, string> {
  const choices: Record<string, string> = {};
  const allowed =
    kind === "brief" ? ["service", "budget", "targetDate"] : ["date", "slot"];
  for (const name of allowed) {
    const field = Reflect.get(value, name);
    if (typeof field === "string" && field.length <= 80) choices[name] = field;
  }
  return choices;
}
