import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  preview: {
    allowedHosts: ["https://seduce-smirk-unabashed.ngrok-free.dev"],
  },
  server: {
    host: true,
    allowedHosts: "all",
    cors: true,
  },
});
