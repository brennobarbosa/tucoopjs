import { copyFile, mkdir, readdir, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const pkgRoot = path.resolve(__dirname, "..");
const src = path.resolve(pkgRoot, "..", "tucoopy", "examples", "out");
const dst = path.join(pkgRoot, "demo", "specs");

try {
  await stat(src);
} catch {
  console.warn(`Skipping demo specs copy (missing): ${src}`);
  process.exit(0);
}

await mkdir(dst, { recursive: true });

async function copyDirSafe(from, to) {
  await mkdir(to, { recursive: true });
  const entries = await readdir(from, { withFileTypes: true });
  for (const e of entries) {
    const fromPath = path.join(from, e.name);
    const toPath = path.join(to, e.name);
    if (e.isDirectory()) {
      await copyDirSafe(fromPath, toPath);
      continue;
    }
    if (!e.isFile()) continue;
    try {
      await copyFile(fromPath, toPath);
    } catch (err) {
      console.warn(`Warn: failed to copy ${fromPath} -> ${toPath}: ${err?.code ?? err}`);
    }
  }
}

await copyDirSafe(src, dst);
console.log(`Copied ${src} -> ${dst} (best-effort)`);
