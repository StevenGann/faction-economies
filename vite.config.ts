import { defineConfig } from "vite";

export default defineConfig({
  base: "/faction-economies/",
  // Keep the SDK's own HTML test pages out of dependency discovery.
  optimizeDeps: { entries: ["index.html"] },
  server: { watch: { ignored: ["**/build/emsdk/**", "**/build/native/**"] } },
});
