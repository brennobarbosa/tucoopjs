import { defineConfig } from "tsup";

// Note: tsup does not output "true UMD" (AMD/CommonJS wrapper). It outputs an IIFE global build,
// which is usually what people want for direct <script> usage.
export default defineConfig({
  entry: ["src/index.ts"],
  format: ["iife"],
  globalName: "TUCoopCore",
  outDir: "dist/umd",
  platform: "browser",
  target: "es2022",
  splitting: false,
  sourcemap: true,
  clean: true,
  minify: true,
  dts: false,
});

