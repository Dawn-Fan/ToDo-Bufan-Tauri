import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

// Tauri 期望前端在固定端口、不自动打开浏览器。
export default defineConfig({
  plugins: [vue()],
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    host: "127.0.0.1",
  },
  envPrefix: ["VITE_", "TAURI_"],
  build: {
    target: "es2021",
    minify: "esbuild",
    sourcemap: false,
  },
});
