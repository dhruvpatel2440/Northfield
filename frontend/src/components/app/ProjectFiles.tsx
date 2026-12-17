import { useNotificationRefresh } from "@/lib/use-notification-refresh";
import { RetainedViews } from "./RetainedViews";
import { useListPreference } from "./WorkspaceLayout";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Download, FileUp } from "lucide-react";
import { primaryAction, secondaryAction } from "@/components/site/Content";
import { FILE_ACCEPT, MAX_FILE_BYTES, type ProjectFile } from "@/lib/project-files-contract";
import { Panel, Status } from "./Workspace";
import { RecordPages, WorkspaceBoard } from "./WorkspaceLayout";

const fileSize = (bytes: number) => bytes >= 1024 * 1024 ? (bytes / (1024 * 1024)).toFixed(1) + " MB" : Math.max(1, Math.ceil(bytes / 1024)) + " KB";
type FileProject = { id: string; title: string; published?: boolean };
export function ProjectFileLibrary({ projects, founder = false, onChanged }: { projects: FileProject[]; founder?: boolean; onChanged?: () => void }) {
  const [selected, setSelected] = useListPreference<string>("files-project", "");
  const project = projects.find(item => item.id === selected) ?? projects[0];
  if (!project) return <Panel title="Project files"><p>{founder ? "Create a project before adding files." : "Files will appear when the studio shares a project with you."}</p></Panel>;
  const picker = <label className="field">Choose project<select value={project.id} onChange={event => setSelected(event.target.value)}>{projects.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>;
  return <RetainedViews current={project.id} views={Object.fromEntries(projects.map(item => [item.id, <ProjectFiles key={item.id} project={item} founder={founder} picker={picker} {...(onChanged ? { onChanged } : {})} />]))} />;
}
export function ProjectFilesDisclosure(props: { project: FileProject; founder?: boolean; onChanged?: () => void }) {
  const [open, setOpen] = useState(false);
  return <details className="workspace-disclosure mt-5" onToggle={event => { if (event.currentTarget.open) setOpen(true); }}><summary>Project files and deliverables</summary>{open && <div className="p-2 sm:p-3"><ProjectFiles {...props} /></div>}</details>;
}
export function ProjectFiles({ project, founder = false, onChanged, picker }: { project: FileProject; founder?: boolean; onChanged?: () => void; picker?: ReactNode }) {
  const [files, setFiles] = useState<ProjectFile[]>([]), [loading, setLoading] = useState(true), [message, setMessage] = useState("");
  const [pending, setPending] = useState(false), [selected, setSelected] = useState<File | null>(null);
  const [query, setQuery] = useListPreference<string>("files-search:" + project.id, "");
  const [review, setReview] = useState<{ id: string; action: "publish" | "remove"; published?: boolean; key: string } | null>(null);
  const retry = useRef({ fingerprint: "", key: "" });
  const [downloading, setDownloading] = useState<string | null>(null);
  const downloadLock = useRef(false);
  const suffix = founder ? "&founder=1" : "";
  const endpoint = "/api/project-files?project=" + encodeURIComponent(project.id) + suffix;
  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const response = await fetch(endpoint, { cache: "no-store", signal: signal ?? null });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message ?? "Files could not be loaded.");
      if (!signal?.aborted) setFiles(data.files);
    } catch (error) { if (!signal?.aborted) setMessage(error instanceof Error ? error.message : "Files could not be loaded."); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, [endpoint]);
  useNotificationRefresh("files", load);
  useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort(); }, [load]);
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected || pending) return;
    const form = event.currentTarget;
    if (!selected.size || selected.size > MAX_FILE_BYTES) { setMessage("Choose a file between 1 byte and 20 MB."); return; }
    const fingerprint = [selected.name, selected.size, selected.lastModified].join(":");
    if (retry.current.fingerprint !== fingerprint) retry.current = { fingerprint, key: crypto.randomUUID() };
    setPending(true); setMessage("");
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/octet-stream", "x-northfield-file": encodeURIComponent(JSON.stringify({ project: project.id, name: selected.name, size: selected.size, kind: founder ? "deliverable" : "asset", requestKey: retry.current.key })) }, body: selected });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "Upload failed. Please retry.");
      form.reset(); setSelected(null); retry.current = { fingerprint: "", key: "" };
      setMessage(founder ? "Uploaded privately. Review and share the deliverable when ready." : "Asset uploaded. Your studio can now download it.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Upload could not be confirmed. Retry the same file safely."); }
    finally { setPending(false); }
  }
  async function change() {
    if (!review || pending) return;
    setPending(true); setMessage("");
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: review.action, project: project.id, id: review.id, requestKey: review.key, ...(review.action === "publish" ? { published: review.published } : {}) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message ?? "Could not save file visibility.");
      setReview(null); setMessage("File access updated."); await load(); if (founder) onChanged?.();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save. Retry safely."); }
    finally { setPending(false); }
  }
  async function download(file: ProjectFile) {
    if (downloadLock.current) return;
    downloadLock.current = true; setDownloading(file.id); setMessage("");
    try {
      const response = await fetch(endpoint + "&download=" + encodeURIComponent(file.id), { cache: "no-store" });
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.message ?? "Download failed. Please retry.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = file.name;
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Download failed. Please retry."); }
    finally { downloadLock.current = false; setDownloading(null); }
  }
  const matches = (file: ProjectFile) => file.name.toLowerCase().includes(query.trim().toLowerCase());
  const uploadCard = <Panel title={founder ? "Upload a deliverable" : "Upload a project asset"} accent={!!picker}>
    {picker && <div className="mb-4">{picker}</div>}
    <p className="text-sm text-muted-foreground">{founder ? "Client assets and private studio deliverables. Share a deliverable explicitly to make it available to this client organisation." : "Upload your logos, images and project documents. Assets are shared with your organisation and the studio."}</p>
    {founder && project.published === false && <p className="mt-3 text-sm">This project is private. Share it from Projects before sharing deliverables. <a className="underline" href="/console?tab=projects">Manage project visibility</a></p>}
    <form onSubmit={upload} className="mt-5 grid min-w-0 gap-3">
      <label className="field">{founder ? "Upload studio deliverable" : "Upload project asset"}<input type="file" accept={FILE_ACCEPT} required disabled={pending} onChange={event => { setSelected(event.target.files?.[0] ?? null); retry.current = { fingerprint: "", key: "" }; setMessage(""); }} className="w-full min-w-0 max-w-full text-sm" /></label>
      <p className="text-xs text-muted-foreground">PNG, JPG, WebP, PDF or ZIP · up to 20 MB each. Use ZIP for other brand/source assets. Files download as attachments.</p>
      {selected && <p className="break-all text-sm">{selected.name} · {fileSize(selected.size)}</p>}
      <button type="submit" disabled={pending || !selected} className={primaryAction}><FileUp size={16} aria-hidden />{pending ? "Saving…" : founder ? "Upload privately" : "Upload asset"}</button>
    </form>
    <p role="status" aria-live="polite" className="mt-3 break-words text-sm">{message}</p>
  </Panel>;
  const searchCard = <Panel title={project.title + " · Files"}>
    <button type="button" disabled={loading || pending} className={secondaryAction} onClick={() => { setMessage(""); void load(); }}>Refresh files</button>
    {loading && <p role="status" className="mt-4 text-sm">Loading project files…</p>}
    {!loading && !files.length && <p className="mt-4 text-sm text-muted-foreground">No shared files yet. New uploads will appear here.</p>}
    <label className="field mt-4">Search project files<input type="search" maxLength={100} value={query} onChange={event => setQuery(event.target.value)} /></label>
    {files.length > 0 && !files.some(matches) && <p className="mt-4 text-sm text-muted-foreground">No files match this search.</p>}
  </Panel>;
  const library = <RecordPages label="files" listKey={"files:" + project.id} singleColumn={!picker} items={files} identify={file => file.id} matches={matches} filterKey={query} render={file => <article className="grid min-w-0 gap-3 workspace-inset border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="min-w-0 break-all font-medium">{file.name}</h3><Status tone={file.published ? "good" : "neutral"}>{file.kind === "asset" ? "Client asset" : file.published ? "Shared deliverable" : "Private deliverable"}</Status></div>
      <p className="text-xs text-muted-foreground">{fileSize(file.size)} · Revision {file.revision} · {new Date(file.created_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</p>
      <div className="flex flex-wrap gap-2"><a href={endpoint + "&download=" + encodeURIComponent(file.id)} download={file.name} aria-disabled={downloading !== null} onClick={event => { event.preventDefault(); void download(file); }} className={secondaryAction}><Download size={15} aria-hidden />{downloading === file.id ? "Downloading…" : "Download"}</a>
        {founder && file.kind === "deliverable" && <button type="button" disabled={pending || (!file.published && project.published === false)} className={secondaryAction} onClick={() => setReview({ id: file.id, action: "publish", published: !file.published, key: crypto.randomUUID() })}>{file.published ? "Make private" : "Share with client"}</button>}
        {(founder || file.mine) && <button type="button" disabled={pending} className={secondaryAction} onClick={() => setReview({ id: file.id, action: "remove", key: crypto.randomUUID() })}>Remove file</button>}
      </div>
      {review?.id === file.id && <div className="grid gap-3 rounded-xl border border-rule p-3"><p className="break-words text-sm">{review.action === "remove" ? "Permanently remove this file? Its download will stop working immediately." : review.published ? "Share this deliverable with the project organisation and request review? This creates a new project revision; older approvals do not approve it." : "Make this deliverable private? This removes client download access and creates a new project revision."}</p>{file.kind === "deliverable" && file.published && review.action === "remove" && <p className="text-sm">Removing a shared deliverable also creates a new review revision.</p>}<div className="flex flex-wrap gap-2"><button type="button" disabled={pending} className={primaryAction} onClick={() => void change()}>{pending ? "Saving…" : "Confirm file change"}</button><button type="button" disabled={pending} className={secondaryAction} onClick={() => setReview(null)}>Cancel</button></div></div>}
    </article>} />;
  return picker ? <WorkspaceBoard tools={<>{uploadCard}{searchCard}</>}>{library}</WorkspaceBoard> : <div className="workspace-card-stack">{uploadCard}{searchCard}{library}</div>;
}
