import { build as esbuild } from "esbuild";
import { execSync } from "node:child_process";
import path from "node:path";

console.log("Building ReLoop client...");
execSync("vite build", { stdio: "inherit" });

console.log("Building ReLoop server...");
await esbuild({
  entryPoints: ["server/index.ts"],
  bundle: true,
  platform: "node",
  format: "cjs",
  outfile: "dist/index.cjs",
  packages: "external",
  define: { "process.env.NODE_ENV": '"production"' },
});
console.log("Build complete.");