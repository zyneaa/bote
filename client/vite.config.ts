import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // host: true => listen on 0.0.0.0 so other devices on the network can reach
    // the dev server via this machine's IP (e.g. http://192.168.x.x:5173).
    host: true,
    port: 5173,
    // Accept requests from any Host header (Vite's DNS-rebinding guard would
    // otherwise reject access via a LAN IP).
    allowedHosts: true,
    proxy: {
      "/api": {
        target: process.env.VITE_PROXY_TARGET || "http://localhost:8080",
        changeOrigin: true,
      },
    },
  },
});
