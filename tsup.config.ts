import type { Options } from "tsup";
import { defineConfig } from "tsup";

const shared: Options = {
  format: "esm",
  platform: "browser",
  target: "es2022",
  splitting: false,
  minify: true,
  dts: false,
};

export default defineConfig([
  // Modules for <script type="module">: the drawing functions, and the script that reads `data-drawing`
  // and `data-python`, which starts the worker from the file next to it.
  {
    ...shared,
    entry: { drawings: "src/index.ts", page: "src/page.ts", "python-worker": "src/python-worker.ts" },
    outDir: "dist/browser",
    sourcemap: true,
    clean: true,
  },
  // The documentation. Other sites can load `page.js` from it.
  ...["docs/en/javascripts", "docs/pt/javascripts"].map((outDir): Options => ({
    ...shared,
    entry: { page: "src/page.ts", "python-worker": "src/python-worker.ts", demo: "demo/src/index.ts" },
    outDir,
    loader: { ".css": "text" },
  })),
]);
