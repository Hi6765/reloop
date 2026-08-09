import express from "express";
import path from "node:path";

const app = express();
const port = Number(process.env.PORT || 5000);
const root = process.cwd();

if (process.env.NODE_ENV === "development") {
  const { createServer } = await import("vite");
  const vite = await createServer({
    configFile: path.resolve(root, "vite.config.ts"),
    server: { middlewareMode: true, hmr: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
} else {
  const publicPath = path.resolve(root, "dist/public");
  app.use(express.static(publicPath));
  app.get("*", (_req, res) => res.sendFile(path.join(publicPath, "index.html")));
}

app.listen(port, "0.0.0.0", () => {
  console.log(`SignalNest listening on port ${port}`);
});