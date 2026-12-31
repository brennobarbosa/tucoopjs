import type { Options } from "tsup";
import { defineConfig } from "tsup";

const shared: Options = {
  platform: "browser",
  target: "es2022",
  splitting: false,
  sourcemap: true,
  minify: true,
  dts: false,
};

export default defineConfig([
  // Everything, as a global variable for a plain <script>. It is an IIFE, not a true UMD.
  { ...shared, entry: ["src/index.ts"], format: "iife", globalName: "TUCoopCore", outDir: "dist/umd", clean: true },
  // Modules for <script type="module">: the drawing functions, and the script that reads `data-drawing`.
  {
    ...shared,
    entry: { drawings: "src/explorer/index.ts", page: "src/page.ts" },
    format: "esm",
    outDir: "dist/browser",
    clean: true,
  },
  // The documentation. Other sites can load `page.js` from it.
  ...["docs/en/javascripts", "docs/pt/javascripts"].map(
    (outDir): Options => ({
      ...shared,
      entry: { page: "src/page.ts", demo: "demo/src/index.ts" },
      format: "esm",
      outDir,
      sourcemap: false,
      loader: { ".css": "text" },
    })
  ),
]);
