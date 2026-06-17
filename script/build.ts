import { build } from "esbuild";
import { execSync } from "child_process";
import path from "path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

// 1. Build the frontend with Vite
console.log("Building client…");
execSync("npx vite build", { cwd: root, stdio: "inherit" });

// 2. Bundle the server with esbuild (CJS for Node compatibility)
console.log("Building server…");
await build({
  entryPoints: [path.join(root, "server/index.ts")],
  bundle: true,
  platform: "node",
  format: "cjs",
  outfile: path.join(root, "dist/index.cjs"),
  packages: "external",
  define: {
    "import.meta.dirname": "__dirname",
    "process.env.NODE_ENV": '"production"',
  },
});

console.log("Build complete ✓");
