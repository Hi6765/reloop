import express from "express";
import path from "node:path";
import { analyzeWasteImage, ImageInputError, XaiAnalysisError } from "./xaiVision";

const app = express();
const port = Number(process.env.PORT || 5000);
const root = process.cwd();
const ANALYSIS_WINDOW_MS = 10 * 60 * 1000;
const MAX_ANALYSES_PER_WINDOW = 30;
const MAX_CONCURRENT_ANALYSES = 2;
let analysisWindowStartedAt = Date.now();
let analysesInWindow = 0;
let analysesInFlight = 0;

app.use(express.json({ limit: "10mb" }));
app.post("/api/analyze", async (req, res) => {
  const imageDataUrl = req.body?.imageDataUrl;
  if (typeof imageDataUrl !== "string") {
    res.status(400).json({ error: "Upload an image to analyze." });
    return;
  }

  if (Date.now() - analysisWindowStartedAt >= ANALYSIS_WINDOW_MS) {
    analysisWindowStartedAt = Date.now();
    analysesInWindow = 0;
  }
  if (analysesInWindow >= MAX_ANALYSES_PER_WINDOW || analysesInFlight >= MAX_CONCURRENT_ANALYSES) {
    res.status(429).json({ error: "The shared analysis limit has been reached. Please wait a few minutes and try again." });
    return;
  }

  analysesInWindow += 1;
  analysesInFlight += 1;
  try {
    const analysis = await analyzeWasteImage(imageDataUrl);
    res.json({ analysis });
  } catch (error) {
    const status = error instanceof ImageInputError ? 400
      : error instanceof XaiAnalysisError ? error.statusCode : 502;
    const message = error instanceof ImageInputError || error instanceof XaiAnalysisError
      ? error.message
      : "xAI could not analyze this image right now. Please try again.";
    console.error("ReLoop image analysis failed", status);
    res.status(status).json({ error: message });
  } finally {
    analysesInFlight -= 1;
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