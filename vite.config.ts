import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { tanstackRouter } from "@tanstack/router-plugin/vite";

export default defineConfig({
  base: "/shirube/",
  plugins: [
    // tanstackRouter は react() より前に置く必要がある。
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
      // 生成される routeTree.gen.ts の import に .tsx を付与する。tsconfig の
      // allowImportingTsExtensions と揃えるため。
      addExtensions: true,
    }),
    react(),
  ],
});
