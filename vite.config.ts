import { defineConfig } from "vite";

export default defineConfig({
  // Relative asset paths so the build works under GitHub Pages' /<repo>/ sub-path
  // as well as when served from the root.
  base: "./",
});
