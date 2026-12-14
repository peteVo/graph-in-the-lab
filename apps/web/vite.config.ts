import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const apiPort = process.env.GRAPH_IN_THE_LAB_API_PORT ?? "8000";
const proxy = { "/api": `http://127.0.0.1:${apiPort}` };

export default defineConfig({
  plugins: [react()],
  server: { host: "127.0.0.1", port: 5173, strictPort: true, proxy },
  preview: { host: "127.0.0.1", strictPort: true, proxy },
});
