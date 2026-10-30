import { ReplitConnectors } from "@replit/connectors-sdk";
import type { ConfidenceLevel, RecyclingStatus, WasteAnalysis, WasteCategory } from "../client/src/lib/api";

const connectors = new ReplitConnectors();
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const MODEL_CACHE_MS = 30 * 60 * 1000;

const CATEGORIES: WasteCategory[] = [
  "Battery",
  "Phone or tablet",
  "Computer or accessory",
  "Display or monitor",
  "Cable or charger",
  "Small appliance",
  "Large appliance",
  "Other electronics",
  "Not e-waste",
  "Uncertain",
];
const STATUSES: RecyclingStatus[] = [
  "recyclable",
  "special-handling",
  "reuse-first",
  "not-e-waste",
  "uncertain",
];
const CONFIDENCE: ConfidenceLevel[] = ["low", "medium", "high"];

export class ImageInputError extends Error {}

export class XaiAnalysisError extends Error {
  constructor(message: string, public readonly statusCode: number) {
    super(message);
    this.name = "XaiAnalysisError";
  }
}

type XaiModel = {
  id: string;
  aliases?: string[];
  input_modalities?: string[];
  output_modalities?: string[];
};

let cachedModelId = "";
let modelCacheExpiresAt = 0;

type XaiRequestOptions = {
  method: "GET" | "POST";
  headers?: Record<string, string>;
  body?: string;
};

async function requestXai(path: string, options: XaiRequestOptions): Promise<Response> {
  const apiKey = process.env["xAI"]?.trim();
  if (apiKey) {
    return fetch(`https://api.x.ai${path}`, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${apiKey}`,
      },
    });
  }
  return connectors.proxy("xai", path, options);
}

function parseImageDataUrl(imageDataUrl: string): { dataUrl: string; mimeType: "image/jpeg" | "image/png" } {
  if (imageDataUrl.length > 9 * 1024 * 1024) {
    throw new ImageInputError("That image is too large. Choose one under 6 MB.");
  }
  const match = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/]+={0,2})$/.exec(imageDataUrl);
  if (!match) {
    throw new ImageInputError("Upload a JPG or PNG image. WebP images are converted in your browser.");
  }

  const mimeType = match[1] === "jpeg" ? "image/jpeg" : "image/png";
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMAGE_BYTES) {
    throw new ImageInputError("That image is too large or could not be read. Choose one under 6 MB.");
  }
  const isJpeg = mimeType === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng = mimeType === "image/png"
    && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (!isJpeg && !isPng) {
    throw new ImageInputError("That file does not appear to be a valid JPG or PNG image.");
  }
  return { dataUrl: `data:${mimeType};base64,${bytes.toString("base64")}`, mimeType };
}

async function parseProviderError(response: Response): Promise<never> {
  const body = await response.text().catch(() => "");
  if (
    response.status === 401
    || response.status === 403
    || /incorrect api key|invalid api key|unauthenticated:no-credentials/i.test(body)
  ) {
    throw new XaiAnalysisError(
      "xAI rejected its API key. Check the xAI secret or connected integration in Replit, then try again.",
      503,
    );
  }
  if (response.status === 429) {
    throw new XaiAnalysisError("xAI is busy or rate-limited. Wait a moment and try again.", 503);
  }
  throw new XaiAnalysisError("xAI could not analyze this image right now. Please try again.", 502);
}

async function getVisionModel(): Promise<string> {
  if (cachedModelId && Date.now() < modelCacheExpiresAt) return cachedModelId;

  let response: Response;
  try {
    response = await requestXai("/v1/language-models", { method: "GET" });
  } catch {
    throw new XaiAnalysisError("Could not reach the xAI connection. Check it in Replit Integrations.", 503);
  }
  if (!response.ok) return parseProviderError(response);

  const result = await response.json().catch(() => null) as { models?: XaiModel[] } | null;
  const models = (result?.models || []).filter((model) => {
    const inputs = (model.input_modalities || []).map((value) => value.toLowerCase());
    const outputs = (model.output_modalities || []).map((value) => value.toLowerCase());
    return model.id && inputs.includes("image") && outputs.includes("text");
  });
  if (!models.length) {
    throw new XaiAnalysisError("No xAI model with image understanding is available for this connection.", 503);
  }

  const latest = models.find((model) => model.aliases?.some((alias) => /latest/i.test(alias)));
  cachedModelId = latest?.id || models[0].id;
  modelCacheExpiresAt = Date.now() + MODEL_CACHE_MS;
  return cachedModelId;
}

function textValue(value: unknown, fallback: string, maxLength: number): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\b\d{1,3}(?:\.\d+)?\s?%\s*/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
  return cleaned || fallback;
}

function textList(value: unknown, fallback: string[], maxItems: number): string[] {
  if (!Array.isArray(value)) return fallback;
  const cleaned = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => textValue(item, "", 220))
    .filter(Boolean)
    .slice(0, maxItems);
  return cleaned.length ? cleaned : fallback;
}

function validateAnalysis(value: unknown): WasteAnalysis {
  const analysis = value && typeof value === "object" ? value as Record<string, unknown> : {};
  let category = CATEGORIES.includes(analysis.category as WasteCategory) ? analysis.category as WasteCategory : "Uncertain";
  let status = STATUSES.includes(analysis.status as RecyclingStatus) ? analysis.status as RecyclingStatus : "uncertain";
  let confidence = CONFIDENCE.includes(analysis.confidence as ConfidenceLevel) ? analysis.confidence as ConfidenceLevel : "low";

  if (category === "Uncertain") {
    status = "uncertain";
    confidence = "low";
  } else if (category === "Not e-waste") {
    status = "not-e-waste";
  }

  const requiredSafetyNotes: string[] = [];
  if (category === "Battery") {
    requiredSafetyNotes.push("Do not put batteries in household recycling. Use a dedicated battery drop-off or local hazardous-waste program.");
  }
  if (category === "Phone or tablet") {
    requiredSafetyNotes.push("Phones and tablets may contain lithium batteries. Do not open, crush, or puncture the device.");
  }
  if (category === "Display or monitor") {
    requiredSafetyNotes.push("Keep the screen intact. Do not break or dismantle it.");
  }

  const fallbackSteps = category === "Uncertain"
    ? ["Take a clearer photo of the whole item and visible labels.", "Ask your local waste authority or a qualified recycler before disposing of it."]
    : category === "Not e-waste"
      ? ["Check your local rules for the material shown.", "Do not place it in an electronics drop-off unless the receiver accepts it."]
      : ["Consider repair or reuse if the item still works.", "Check a certified electronics recycler or retailer take-back program.", "Confirm local acceptance rules before visiting."];
  const safetyNotes = [
    ...textList(analysis.safetyNotes, [], 4),
    ...requiredSafetyNotes,
  ].filter((note, index, all) => all.indexOf(note) === index).slice(0, 5);

  return {
    itemName: textValue(analysis.itemName, "Uncertain item", 80),
    category,
    status,
    confidence,
    whatISee: `${textValue(analysis.whatISee, "The photo provides an uncertain visual match.", 320)} This is an AI estimate, not a measured accuracy score.`,
    nextSteps: textList(analysis.nextSteps, fallbackSteps, 5),
    safetyNotes,
    whereToTake: category === "Not e-waste"
      ? "This may not belong at an electronics recycling facility; check your local waste authority."
      : "Check a certified electronics recycler, manufacturer take-back program, or retailer collection point.",
    locationNote: "Acceptance and preparation rules vary by location. Confirm with the receiving program before visiting.",
  };
}

export async function analyzeWasteImage(imageDataUrl: string): Promise<WasteAnalysis> {
  const { dataUrl } = parseImageDataUrl(imageDataUrl);
  const model = await getVisionModel();

  let response: Response;
  try {
    response = await requestXai("/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_completion_tokens: 800,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: [
              "You identify likely household electronics and give cautious e-waste guidance from photos.",
              "Return one JSON object with itemName, category, status, confidence, whatISee, nextSteps, and safetyNotes.",
              "category must be one of: Battery, Phone or tablet, Computer or accessory, Display or monitor, Cable or charger, Small appliance, Large appliance, Other electronics, Not e-waste, Uncertain.",
              "status must be one of: recyclable, special-handling, reuse-first, not-e-waste, uncertain. confidence must be low, medium, or high.",
              "Use Uncertain and low confidence if the image is unclear or the item cannot be identified. A photo cannot establish local recycling acceptance.",
              "Never invent a local facility or claim a numerical accuracy percentage. Prefer safe handling, reuse, and checking local rules.",
              "Do not recommend dismantling, puncturing, crushing, breaking, or placing batteries in household recycling.",
            ].join(" "),
          },
          {
            role: "user",
            content: [
              { type: "text", text: "Identify the visible item and return practical, concise recycling guidance. If unsure, say so." },
              { type: "image_url", image_url: { url: dataUrl, detail: "auto" } },
            ],
          },
        ],
      }),
    });
  } catch {
    throw new XaiAnalysisError("Could not reach xAI. Check the connection and try again.", 503);
  }
  if (!response.ok) return parseProviderError(response);

  const completion = await response.json().catch(() => null) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  } | null;
  const content = completion?.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new XaiAnalysisError("xAI returned an incomplete result. Please try again.", 502);
  }
  try {
    return validateAnalysis(JSON.parse(content));
  } catch (error) {
    if (error instanceof XaiAnalysisError) throw error;
    throw new XaiAnalysisError("xAI returned an unreadable result. Please try again.", 502);
  }
}
