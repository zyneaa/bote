import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // host: true => listen on 0.0.0.0 so phones on the LAN can reach the dev server.
    host: true,
    port: 5173,
    // Allow requests coming from a LAN IP Host header (Vite's DNS-rebinding guard).
    allowedHosts: true,
    proxy: {
      "/api": {
        target: process.env.VITE_PROXY_TARGET || "http://localhost:8080",
        changeOrigin: true,
      },
    },
  },
});
