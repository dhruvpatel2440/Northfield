import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import type { Invoice } from "@/lib/billing-contract";
import { invoiceUpiIntent, paymentOpen, PROOF_LIMIT } from "@/lib/payment-contract";
import { profileSchema, type ClientProfile } from "@/lib/profile-contract";
import { secondaryAction } from "../site/Content";

export function useInvoiceClock() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  return now;
}
export function InvoiceQr({ invoice, now }: { invoice: Invoice; now: number }) {
  const [qr, setQr] = useState(""), [error, setError] = useState(false);
  const intent = invoiceUpiIntent(invoice), open = paymentOpen(invoice, now);
  useEffect(() => {
    let active = true; setQr(""); setError(false);
    if (open) void import("qrcode").then(module => module.toDataURL(intent, { errorCorrectionLevel: "M", margin: 4, width: 240 })).then(value => { if (active) setQr(value); }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [intent, open]);
  if (!open) return null;
  return <div className="w-60 max-w-full shrink-0">{qr ? <img src={qr} width={240} height={240} alt={`Amount-specific UPI QR for invoice ${invoice.number}`} className="h-auto w-full rounded-xl" /> : <p role="status">{error ? "QR unavailable. Use the UPI details." : "Preparing your invoice QR…"}</p>}<p className="mt-2 text-xs">Manual UPI QR · valid in this checkout until {new Date(invoice.expires_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST. A saved QR can still transfer money after this session closes. Late transfers need separate bank reconciliation.</p></div>;
}
export function InvoiceContact({ invoice }: { invoice: Invoice }) {
  const billing = invoice.billing_snapshot;
  return <div className="my-4 break-words text-sm"><p className="font-semibold">Billing details</p>{billing && Object.keys(billing).length ? <><p>{billing.full_name} · {billing.business_name}</p><p>{billing.email} · {billing.phone}</p>{billing.city && <p>{billing.city}</p>}</> : <p>{invoice.organization_name || "Historical invoice — billing contact snapshot was not recorded."}{invoice.current_customer && <span className="mt-2 block">Current account contact · {invoice.current_customer.full_name} · {invoice.current_customer.business_name} · {invoice.current_customer.email} · {invoice.current_customer.phone}</span>}</p>}</div>;
}
export function CheckoutBillingDetails({ onChange }: { onChange: (profile: ClientProfile) => void }) {
  const [profile, setProfile] = useState<ClientProfile>({ full_name: "", business_name: "", phone: "", city: "" });
  const [email, setEmail] = useState(""), [message, setMessage] = useState("Loading your billing details…");
  const dirty = useRef(false), onChangeRef = useRef(onChange); onChangeRef.current = onChange;
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/profile", { cache: "no-store", signal: controller.signal }).then(async response => { if (!response.ok) throw new Error(); return response.json(); }).then(data => { if (controller.signal.aborted) return; setEmail(data.email); setMessage(""); if (!dirty.current) { setProfile(data.profile); onChangeRef.current(data.profile); } }).catch(() => { if (!controller.signal.aborted) setMessage("Enter your billing details. Your verified account email is bound by the server."); });
    return () => controller.abort();
  }, []);
  function change(key: keyof ClientProfile, value: string) { dirty.current = true; const next = { ...profile, [key]: value }; setProfile(next); onChange(next); }
  return <fieldset className="my-4 grid gap-3"><legend className="mb-3 font-semibold">Billing details</legend>{([['full_name','Full name'],['business_name','Business / organisation'],['phone','Phone'],['city','City · optional']] as const).map(([key, label]) => <label key={key} className="field">{label}<input value={profile[key]} maxLength={key === 'phone' ? 25 : 100} autoComplete={key === 'phone' ? 'tel' : key === 'full_name' ? 'name' : key === 'city' ? 'address-level2' : 'organization'} onChange={event => change(key, event.target.value)} /></label>)}<p className="break-words text-xs">Verified account email: {email || "confirmed securely on invoice creation"}. Existing invoices retain their frozen billing details.</p>{message && <p role="status" className="text-xs">{message}</p>}</fieldset>;
}
export const validBillingDetails = (value: unknown) => profileSchema.safeParse(value);

export function WorkspaceCheckoutLink({ invoice, temporaryTab = false }: { invoice: string; temporaryTab?: boolean }) {
  const search = { tab: "billing" as const, action: "checkout" as const, order: invoice, stage: "payment" as const };
  return <div className="mt-3 flex flex-wrap gap-3"><Link to="/space" search={search} {...(temporaryTab ? { target: "_blank", rel: "noopener noreferrer" } : {})} className={secondaryAction}>Open secure checkout{temporaryTab ? " in a new tab" : ""}</Link>{temporaryTab && <Link to="/space" search={search} className="inline-link">Open in this tab instead</Link>}</div>;
}

export function ProofUpload({ invoice, onChange }: { invoice: Invoice; onChange: (id: string | undefined) => void }) {
  const [file, setFile] = useState<File>(), [proof, setProof] = useState<string>(), [message, setMessage] = useState(""), [pending, setPending] = useState(false);
  const key = useRef(crypto.randomUUID());
  async function upload() {
    if (!file || pending) return;
    if (file.size > PROOF_LIMIT) { setMessage("Use a screenshot up to 5 MiB."); return; }
    setPending(true); setMessage("");
    try {
      const response = await fetch("/api/billing?proof=upload&invoice=" + invoice.id, { method: "POST", headers: { "Content-Type": "application/octet-stream", "x-file-name": encodeURIComponent(file.name), "x-proof-key": key.current }, body: file });
      const result = await response.json(); if (!response.ok) throw new Error(result.message);
      setProof(result.id); onChange(result.id); setMessage("Private screenshot ready. Review and submit it with your payment evidence.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Upload failed. Retry the same file."); } finally { setPending(false); }
  }
  async function discard() {
    if (!proof) return; setPending(true);
    try { const response = await fetch("/api/billing?proof=" + proof + "&invoice=" + invoice.id, { method: "DELETE" }); const result = await response.json(); if (!response.ok) throw new Error(result.message); setProof(undefined); onChange(undefined); setMessage("Unused screenshot removed."); key.current = crypto.randomUUID(); } catch (error) { setMessage(error instanceof Error ? error.message : "Removal failed."); } finally { setPending(false); }
  }
  return <div className="workspace-inset grid gap-3 border p-3"><label className="field">Payment screenshot · optional<input type="file" accept="image/png,image/jpeg,image/webp" disabled={pending || !!proof} onChange={event => { setFile(event.target.files?.[0]); key.current = crypto.randomUUID(); }} /></label><p className="text-xs">Private PNG, JPG or WebP, up to 5 MiB. Hide unrelated bank information. A screenshot alone remains pending until the actual reference is obtained and independently matched.</p>{proof ? <button className={secondaryAction} type="button" disabled={pending} onClick={() => void discard()}>Remove unused screenshot</button> : <button className={secondaryAction} type="button" disabled={!file || pending} onClick={() => void upload()}>{pending ? "Uploading…" : "Upload private screenshot"}</button>}<p role="status" className="break-words text-sm">{message}</p></div>;
}
export function ProofLinks({ invoice, proofs, founder = false }: { invoice: string; proofs?: { id: string; invoice_id: string; name: string }[] | undefined; founder?: boolean }) {
  return <div className="mt-3 grid gap-2">{proofs?.filter(proof => proof.invoice_id === invoice).map(proof => <a className="inline-link break-words" key={proof.id} href={"/api/billing?" + new URLSearchParams({ proof: proof.id, invoice, ...(founder ? { founder: "1" } : {}) })}>Download private screenshot · {proof.name}</a>)}</div>;
}
