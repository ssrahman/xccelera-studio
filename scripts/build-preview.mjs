// Builds preview-dist/index.html: one self-contained page (inline JS and CSS) for hosting the
// prototype as a static artifact. Fonts load from Google Fonts; nothing else leaves the page.
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const out = resolve(root, "preview-dist");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const js = await build({
  entryPoints: [resolve(root, "scripts/preview-entry.tsx")],
  bundle: true,
  minify: true,
  write: false,
  format: "iife",
  target: "es2020",
  jsx: "automatic",
  alias: { "@": resolve(root, "src") },
  define: { "process.env.NODE_ENV": '"production"' },
  legalComments: "none",
});

const cssOut = resolve(out, "app.css");
execFileSync(resolve(root, "node_modules/.bin/tailwindcss"), ["-i", resolve(root, "src/styles/globals.css"), "-o", cssOut, "--minify"], { cwd: root, stdio: "inherit" });
const css = readFileSync(cssOut, "utf8");
rmSync(cssOut);

const search =
  "An interactive prototype of Xccelera Studio, a workspace where people and AI agents pursue objectives inside projects. " +
  "Click through three sample projects, plan and approve agent work in the Workbench, activate capabilities and watch the navigation change. " +
  "Dark graphite interface with a blue signal colour from the Xccelera logo; all data and agent activity are simulated.";

const html = `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<title>Xccelera Studio prototype</title>
<meta name="claude:search" content="${search}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600&family=Instrument+Serif&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>${css}</style>
</head>
<body>
<div id="root"></div>
<script>${js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>
`;
writeFileSync(resolve(out, "index.html"), html);
console.log(`preview-dist/index.html ${(html.length / 1024).toFixed(0)} KB`);
