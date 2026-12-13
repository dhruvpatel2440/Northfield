import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CoreStage } from "@/components/core/CoreStage";

afterEach(() => vi.restoreAllMocks());

it("keeps the poster and skips WebGL when reduced motion is requested", () => {
  const original = window.matchMedia;
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({ ...original(query), matches: true }));
  const webgl = vi.spyOn(HTMLCanvasElement.prototype, "getContext");
  const { container } = render(<CoreStage />);

  expect(screen.getByRole("img", { name: /Northfield Core/ })).toBeVisible();
  expect(container.querySelector("canvas")).toBeNull();
  expect(webgl).not.toHaveBeenCalled();
});
