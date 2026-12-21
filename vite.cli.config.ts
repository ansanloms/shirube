import { defineConfig } from "vite";

export default defineConfig({
  publicDir: false,
  build: {
    target: "node26",
    minify: false,
    emptyOutDir: false,
    outDir: "skills/shirube/scripts",
    reportCompressedSize: false,
    lib: {
      entry: "src/cli/main.ts",
      formats: ["es"],
      fileName: () => "validate.mjs",
    },
    rolldownOptions: {
      external: [/^node:/],
    },
  },
});
