import { useEffect, useState, type ReactNode } from "react";
import { WorkspaceTabContext } from "./WorkspaceLayout";

/** Session-memory only: retain visited tabs and native file inputs until this workspace unmounts. */
export function RetainedViews({ current, views }: { current: string; views: Record<string, ReactNode> }) {
  const [visited, setVisited] = useState<string[]>([current]);
  useEffect(() => { setVisited(previous => previous.includes(current) ? previous : [...previous, current]); }, [current]);
  return <>{Object.entries(views).filter(([key]) => key === current || visited.includes(key)).map(([key, view]) => <div key={key} hidden={key !== current}><WorkspaceTabContext.Provider value={key}>{view}</WorkspaceTabContext.Provider></div>)}</>;
}
