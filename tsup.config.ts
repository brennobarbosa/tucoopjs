import type { Options } from "tsup";
import { defineConfig } from "tsup";

const shared: Options = {
  platform: "browser",
  target: "es2022",
  splitting: false,
  sourcemap: true,
  clean: true,
  minify: true,
  dts: false,
};

export default defineConfig([
  // Everything, as a global variable for a plain <script>. It is an IIFE, not a true UMD.
  { ...shared, entry: ["src/index.ts"], format: "iife", globalName: "TUCoopCore", outDir: "dist/umd" },
  // Only the interactive drawings, as a single module for <script type="module">.
  { ...shared, entry: { drawings: "src/explorer/index.ts" }, format: "esm", outDir: "dist/browser" },
]);
