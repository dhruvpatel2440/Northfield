import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useWorkspaceScroll } from "@/components/app/useWorkspaceScroll";

let resize: () => void;
function View({ workspace = "founder", tab }: { workspace?: "client" | "founder"; tab: string }) {
  const ref = useWorkspaceScroll(workspace, tab);
  return <main ref={ref}>Workspace</main>;
}
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  for (const key of Object.keys(localStorage)) if (key.startsWith("northfield-tab-scroll:")) localStorage.removeItem(key);
});
function setup() {
  vi.useFakeTimers();
  vi.stubGlobal("ResizeObserver", class {
    constructor(callback: () => void) { resize = callback; }
    observe() {}
    disconnect() {}
  });
  return vi.spyOn(window, "scrollTo").mockImplementation(() => {});
}

it("restores tab and workspace positions after remount and waits for asynchronous content", () => {
  const scroll = setup();
  localStorage.setItem("northfield-tab-scroll:founder:projects", "850");
  const view = render(<View tab="projects" />);
  vi.advanceTimersByTime(20);
  expect(scroll).toHaveBeenLastCalledWith({ top: 850, behavior: "instant" });
  resize();
  vi.advanceTimersByTime(20);
  expect(scroll).toHaveBeenLastCalledWith({ top: 850, behavior: "instant" });
  view.rerender(<View tab="files" />);
  vi.advanceTimersByTime(20);
  expect(scroll).toHaveBeenLastCalledWith({ top: 0, behavior: "instant" });
  view.rerender(<View workspace="client" tab="projects" />);
  vi.advanceTimersByTime(20);
  expect(scroll).toHaveBeenLastCalledWith({ top: 0, behavior: "instant" });
  view.unmount();
  render(<View tab="projects" />);
  vi.advanceTimersByTime(20);
  expect(scroll).toHaveBeenLastCalledWith({ top: 850, behavior: "instant" });
});

it("lets user scrolling interrupt restoration and saves the new position through tab changes", () => {
  const scroll = setup();
  const view = render(<View tab="projects" />);
  vi.advanceTimersByTime(20);
  fireEvent.wheel(window);
  vi.spyOn(window, "scrollY", "get").mockReturnValue(600);
  fireEvent.scroll(window);
  vi.advanceTimersByTime(20);
  expect(localStorage.getItem("northfield-tab-scroll:founder:projects")).toBe("600");
  scroll.mockClear();
  resize();
  vi.advanceTimersByTime(20);
  expect(scroll).not.toHaveBeenCalled();
  view.rerender(<View tab="files" />);
  expect(localStorage.getItem("northfield-tab-scroll:founder:projects")).toBe("600");
});
