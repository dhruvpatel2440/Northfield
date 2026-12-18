// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// This project targets Node. PDFKit stays external so its package-local font data is traced.
// Worker targets require a different asset strategy. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (process.env["NODE_ENV"] === "development" && process.env["NORTHFIELD_LOCAL_MFA_SKIP"] === "1") {
  process.env["HOST"] ??= "127.0.0.1";
  process.env["NORTHFIELD_RUNTIME"] = "local";
}

const nitroOptions = {
    preset: process.env["VERCEL"] === "1" ? "vercel" : "node-server",
    // Retain PDFKit package-relative font/trie files in serverless builds.
    rollupConfig: { external: ["pdfkit"] },
    traceDeps: ["pdfkit*"],
  };

export default defineConfig({
  vite: { ssr: { external: ["pdfkit"] } },
  nitro: nitroOptions,
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
