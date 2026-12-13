import { useEffect, useState } from "react";
import type { BillingProduct } from "./billing-contract";
export function useCatalog() {
  const [catalog, setCatalog] = useState<BillingProduct[]>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/catalog", { signal: controller.signal }).then(async response => { if (!response.ok) throw new Error("Current prices could not be loaded. Refresh to retry."); return response.json(); }).then(result => setCatalog(result.products)).catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, []);
  return { catalog, error };
}
