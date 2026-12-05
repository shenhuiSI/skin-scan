import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const root = path.dirname(fileURLToPath(import.meta.url));

const WASM_FILES = [
  "vision_wasm_internal.js",
  "vision_wasm_internal.wasm",
  "vision_wasm_nosimd_internal.js",
  "vision_wasm_nosimd_internal.wasm",
];

function mediapipeWasm(): Plugin {
  const srcDir = path.join(root, "node_modules/@mediapipe/tasks-vision/wasm");
  const copyInto = (destDir: string) => {
    fs.mkdirSync(destDir, { recursive: true });
    for (const file of WASM_FILES) {
      fs.copyFileSync(path.join(srcDir, file), path.join(destDir, file));
    }
  };
  return {
    name: "mediapipe-wasm",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const raw = req.url?.split("?")[0] ?? "";
        const needle = "/mediapipe/wasm/";
        const at = raw.lastIndexOf(needle);
        if (at === -1) {
          next();
          return;
        }
        const file = decodeURIComponent(raw.slice(at + needle.length));
        if (!WASM_FILES.includes(file)) {
          next();
          return;
        }
        const abs = path.join(srcDir, file);
        if (!fs.existsSync(abs)) {
          next();
          return;
        }
        res.setHeader(
          "Content-Type",
          file.endsWith(".wasm") ? "application/wasm" : "text/javascript",
        );
        res.setHeader("Cache-Control", "public, max-age=86400");
        fs.createReadStream(abs)
          .on("error", () => {
            if (!res.headersSent) {
              res.statusCode = 404;
              res.end();
            }
          })
          .pipe(res);
      });
    },
    closeBundle() {
      copyInto(path.join(root, "dist/mediapipe/wasm"));
    },
  };
}

export default defineConfig({
  base: process.env.VITE_BASE || "/",
  plugins: [react(), mediapipeWasm()],
  server: {
    host: true,
    port: 5173,
    watch: {
      ignored: ["**/mediapipe/wasm/**"],
    },
    proxy: {
      "/api": "http://127.0.0.1:8787",
    },
  },
});
