import { useEffect } from "react";
/** Refresh retained data after a safe notification target opens, without remounting forms. */
export function useNotificationRefresh(sections: string, refresh: () => void | Promise<void>) {
  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail: unknown = event instanceof CustomEvent ? event.detail : undefined;
      if (detail && typeof detail === "object" && "section" in detail && typeof detail.section === "string" && sections.split(",").includes(detail.section)) void refresh();
    };
    window.addEventListener("northfield-notification-open", onOpen);
    return () => window.removeEventListener("northfield-notification-open", onOpen);
  }, [sections, refresh]);
}
