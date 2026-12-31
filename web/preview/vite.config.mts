import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type Plugin } from "vite";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** Puts the script and styles inside index.html, so the preview is one file that opens anywhere. */
function singleFile(): Plugin {
  return {
    name: "single-file",
    enforce: "post",
    generateBundle(_, bundle) {
      let css = "";
      let js = "";
      for (const [name, file] of Object.entries(bundle)) {
        if (name.endsWith(".css") && file.type === "asset") css += file.source;
        else if (file.type === "chunk") js += file.code;
        else continue;
        delete bundle[name];
      }
      const page = bundle["index.html"];
      if (page?.type !== "asset") throw new Error("index.html is missing from the build");
      const script = js.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
      page.source = String(page.source)
        .replace(/\s*<script type="module"[^>]*><\/script>/, "")
        .replace(/\s*<link rel="stylesheet"[^>]*>/, "")
        .replace("</head>", () => `<style>${css}</style>\n</head>`)
        .replace("</body>", () => `<script type="module">${script}</script>\n</body>`);
    },
  };
}

export default defineConfig({
  root: here("."),
  publicDir: false,
  plugins: [tailwindcss(), singleFile()],
  resolve: {
    alias: [
      { find: "next/link", replacement: here("./shims/link.tsx") },
      { find: "next/navigation", replacement: here("./shims/navigation.ts") },
      { find: "@/lib/groups-api", replacement: here("./shims/groups-api.ts") },
      { find: "@/lib/download", replacement: here("./shims/download.ts") },
      { find: "@/components/offline-support", replacement: here("./shims/offline-support.ts") },
      { find: /^@\//, replacement: here("../src/") },
    ],
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    assetsInlineLimit: Infinity,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 5000,
    rolldownOptions: {
      output: { codeSplitting: false },
      // "use client" only means something to Next.js.
      onLog(level, log, report) {
        if (log.code !== "MODULE_LEVEL_DIRECTIVE") report(level, log);
      },
    },
  },
});
