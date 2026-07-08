import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react({
      include: "**/*.jsx",
    }),
    // Plugin to run build-extension.js after each build
    {
      name: "post-build",
      closeBundle() {
        try {
          execSync("node scripts/build-extension.js", {
            cwd: __dirname,
            stdio: "inherit",
          });
        } catch (error) {
          console.error("Error running build-extension.js:", error);
        }
      },
    },
  ],
  build: {
    outDir: "dist",
    rollupOptions: {
      input: {
        main: "./index.html",
      },
    },
  },
});
