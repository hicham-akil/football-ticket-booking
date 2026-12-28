import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => ({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  esbuild: { jsx: "automatic" },
  plugins: [tailwindcss()],
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/bi/**",
        "**/*.pbix",
        "**/backend/**",
      ],
    },
    proxy: {
      "/api": {
        target:
          loadEnv(mode, process.cwd(), "API_PROXY_TARGET").API_PROXY_TARGET ||
          "http://localhost:8080",
        changeOrigin: true,
      },
    },
  },
}));
