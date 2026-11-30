import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  // No app ID configured → run against the in-memory mock portal.
  const useMock = !env.VITE_PORTAL_APP_ID;

  const mockAliases = useMock
    ? [
        { find: /^@arcgis\/core\/identity\/IdentityManager\.js$/, replacement: here("./mock/IdentityManager.ts") },
        { find: /^@arcgis\/core\/identity\/OAuthInfo\.js$/, replacement: here("./mock/OAuthInfo.ts") },
        { find: /^@arcgis\/core\/portal\/Portal\.js$/, replacement: here("./mock/Portal.ts") },
      ]
    : [];

  return {
    plugins: [react()],
    resolve: {
      alias: [
        ...mockAliases,
        // Use the library source directly so edits hot-reload; no build step needed.
        { find: /^react-auth-for-arcgis$/, replacement: here("../src/index.ts") },
      ],
      // ../src would otherwise pick up the root package's own copy of React.
      dedupe: ["react", "react-dom", "@arcgis/core"],
    },
    server: { fs: { allow: [".."] } },
  };
});
