import express from "express";
import path from "node:path";
import { analyzeWasteImage, ImageInputError } from "./wasteAnalysis";

const app = express();
const port = Number(process.env.PORT || 5000);
const root = process.cwd();

app.use(express.json({ limit: "9mb" }));
app.post("/api/analyze", async (req, res) => {
  try {
    const imageDataUrl = req.body?.imageDataUrl;
    if (typeof imageDataUrl !== "string") {
      res.status(400).json({ error: "Upload an image to analyze." });
      return;
    }
    const analysis = await analyzeWasteImage(imageDataUrl);
    res.json({ analysis });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Image analysis failed.";
    const status = error instanceof ImageInputError ? 400 : 502;
    console.error("Waste image analysis failed:", message);
    res.status(status).json({ error: message });
  }
});
app.use((error: { type?: string }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (error.type === "entity.too.large") {
    res.status(413).json({ error: "That image is too large. Choose one under 6 MB." });
    return;
  }
  if (error instanceof SyntaxError) {
    res.status(400).json({ error: "The image upload request could not be read." });
    return;
  }
  next(error);
});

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
  console.log(`ReLoop listening on port ${port}`);
});