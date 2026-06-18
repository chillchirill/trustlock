import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) => {
  const isFileBuild = mode === "file" || process.env.VITE_FILE_BUILD === "true";

  return {
    base: isFileBuild ? "./" : "/",
    plugins: [react()],
    build: {
      outDir: isFileBuild ? "frontend-static" : "dist",
    },
    test: {
      environment: "jsdom",
      exclude: ["**/node_modules/**", "**/dist/**", "test/contracts/**"],
      globals: true,
      setupFiles: ["./src/test/setup.js"],
    },
  };
});
