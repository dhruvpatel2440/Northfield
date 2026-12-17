import { useEffect, useState } from "react";
import { publicProductSchema, type PublicProduct } from "./template-products";
import { z } from "zod";
export function useCatalog() {
  const [catalog, setCatalog] = useState<PublicProduct[]>();
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/catalog", { signal: controller.signal }).then(async response => { if (!response.ok) throw new Error("Current prices could not be loaded. Refresh to retry."); return response.json(); }).then(result => { setCatalog(z.array(publicProductSchema).parse(result.products)); setError(""); }).catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [revision]);
  return { catalog, error, refresh: () => setRevision(value=>value+1) };
}
