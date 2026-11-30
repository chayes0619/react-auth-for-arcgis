import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  clean: true,
  sourcemap: true,
  // Never bundle peers; consumers share one React and one IdentityManager.
  external: ["react", "react/jsx-runtime", /^@arcgis\/core/],
});
