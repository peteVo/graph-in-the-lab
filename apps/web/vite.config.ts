import { randomBytes } from "node:crypto";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const apiPort = process.env.GRAPH_IN_THE_LAB_API_PORT ?? "8000";
const proxy = {
  "/api": { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false },
};
const local = {
  host: "127.0.0.1",
  strictPort: true,
  cors: false,
  proxy,
  headers: {
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy":
      "default-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'",
  },
};

// Vite injects an inline React refresh preamble only in development.
const nonce = randomBytes(24).toString("base64");
export default defineConfig(({ command, isPreview }) => ({
  html: command === "serve" && !isPreview ? { cspNonce: nonce } : {},
  plugins: [react()],
  build: { license: { fileName: "web-licenses.md" } },
  server: {
    ...local,
    port: 5173,
    headers: {
      ...local.headers,
      "Content-Security-Policy":
        local.headers["Content-Security-Policy"] +
        `; script-src 'self' 'nonce-${nonce}'`,
    },
  },
  preview: local,
}));
