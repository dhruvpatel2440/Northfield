import { createRequire } from "node:module";
import { cpSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
const output = ".vercel/output/functions/__server.func/node_modules";
if (!existsSync(dirname(output))) throw new Error("Vercel server output is missing");
const visited = new Set();
function include(name, requireFrom) {
  const entry = requireFrom.resolve(name);
  let dir = dirname(entry);
  while (!existsSync(join(dir, "package.json"))) {
    const parent = dirname(dir);
    if (parent === dir) throw new Error(`Cannot find package metadata for ${name}`);
    dir = parent;
  }
  const metadata = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  if (visited.has(metadata.name)) return;
  visited.add(metadata.name);
  const target = join(output, metadata.name);
  mkdirSync(dirname(target), { recursive: true });
  cpSync(dir, target, { recursive: true, dereference: true });
  const childRequire = createRequire(join(dir, "package.json"));
  for (const dependency of Object.keys(metadata.dependencies ?? {})) include(dependency, childRequire);
}
include("pdfkit", createRequire(import.meta.url));
console.log(`Packaged PDFKit and ${visited.size - 1} dependencies for Vercel`);
