import OpenAI from "openai";
import type { ConfidenceLevel, RecyclingStatus, WasteAnalysis } from "../client/src/lib/api";

const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const categories = new Set([
  "Battery", "Phone or tablet", "Computer or accessory", "Display or monitor",
  "Cable or charger", "Small appliance", "Large appliance", "Other electronics",
  "Not e-waste", "Uncertain",
]);
const statuses = new Set<RecyclingStatus>([
  "recyclable", "special-handling", "reuse-first", "not-e-waste", "uncertain",
]);
const confidenceLevels = new Set<ConfidenceLevel>(["low", "medium", "high"]);

export class ImageInputError extends Error {}

function decodeImage(dataUrl: string): { mime: string; base64: string } {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match || !ALLOWED_MIME.has(match[1])) {
    throw new ImageInputError("Upload a JPG, PNG, or WebP image.");
  }

  const buffer = Buffer.from(match[2], "base64");
  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) {
    throw new ImageInputError("Choose an image under 6 MB.");
  }

  const validSignature =
    (match[1] === "image/jpeg" && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) ||
    (match[1] === "image/png" && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
    (match[1] === "image/webp" && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP");
  if (!validSignature) throw new ImageInputError("The uploaded file does not look like a supported image.");

  return { mime: match[1], base64: match[2] };
}

function cleanString(value: unknown, fallback: string, max = 420): string {
  if (typeof value !== "string") return fallback;
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) || fallback;
}

function cleanList(value: unknown, fallback: string[], maxItems = 5): string[] {
  if (!Array.isArray(value)) return fallback;
  const cleaned = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => cleanString(item, "", 220))
    .filter(Boolean)
    .slice(0, maxItems);
  return cleaned.length ? cleaned : fallback;
}

function validateAnalysis(value: unknown): WasteAnalysis {
  if (!value || typeof value !== "object") throw new Error("The AI returned an unreadable result. Please try another photo.");
  const item = value as Record<string, unknown>;
  const category = categories.has(String(item.category)) ? String(item.category) as WasteAnalysis["category"] : "Uncertain";
  let status = statuses.has(item.status as RecyclingStatus) ? item.status as RecyclingStatus : "uncertain";
  let confidence = confidenceLevels.has(item.confidence as ConfidenceLevel) ? item.confidence as ConfidenceLevel : "low";
  if (category === "Not e-waste") status = "not-e-waste";
  if (category === "Uncertain") status = "uncertain";
  if (category === "Battery" && status !== "uncertain") status = "special-handling";
  if (status === "uncertain") confidence = "low";

  const safetyNotes = cleanList(item.safetyNotes, ["Do not dismantle electronics."], 3);
  if (category !== "Not e-waste" && !safetyNotes.some((note) => /household trash|curbside/i.test(note))) {
    safetyNotes.push("Do not dismantle this item or put it in household trash or curbside recycling.");
  }
  if (category === "Battery" && !safetyNotes.some((note) => /swollen|leaking|damaged/i.test(note))) {
    safetyNotes.push("If a battery is swollen, leaking, hot, or damaged, do not handle or remove it; contact a qualified recycler or local hazardous-waste service.");
  }

  return {
    itemName: cleanString(item.itemName, "Item not confidently identified", 100),
    category,
    status,
    confidence,
    whatISee: cleanString(item.whatISee, "The image does not show enough detail to identify the item confidently."),
    nextSteps: cleanList(item.nextSteps, ["Take a clearer photo showing the whole item and any labels."]),
    safetyNotes: safetyNotes.slice(0, 4),
    whereToTake: cleanString(item.whereToTake, "Look for a certified e-waste recycler or an electronics retailer take-back program."),
    locationNote: cleanString(item.locationNote, "Accepted items and drop-off rules depend on your local area. Confirm requirements with the recycler before visiting."),
  };
}

export async function analyzeWasteImage(dataUrl: string): Promise<WasteAnalysis> {
  const { mime, base64 } = decodeImage(dataUrl);
  const apiKey = process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
  const baseUrl = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL;
  if (!apiKey || !baseUrl) {
    throw new Error("Image analysis is not configured yet. Try again later.");
  }

  const openai = new OpenAI({ apiKey, baseURL: baseUrl, timeout: 45_000, maxRetries: 1 });
  let result;
  try {
    result = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are ReLoop, an image-based e-waste identification and recycling guidance assistant. Inspect the image and return one JSON object only with these fields: itemName (string), category (one of "Battery", "Phone or tablet", "Computer or accessory", "Display or monitor", "Cable or charger", "Small appliance", "Large appliance", "Other electronics", "Not e-waste", "Uncertain"), status (one of "recyclable", "special-handling", "reuse-first", "not-e-waste", "uncertain"), confidence (one of "low", "medium", "high"), whatISee (one or two cautious sentences), nextSteps (array of 2-5 short strings), safetyNotes (array of 1-4 short strings), whereToTake (short general destination type), locationNote (short reminder that local acceptance/rules vary).

Only identify what is visible. If the image is blurry, obscured, shows multiple ambiguous items, or does not contain enough evidence, choose category "Uncertain", status "uncertain", and confidence "low"; ask for a clearer photo rather than guessing. A confidence level is only a model estimate, never a measured accuracy percentage. Do not claim any accuracy percentage or guarantee that an item is recyclable. Use "special-handling" for batteries, lamps, screens, and other items that need separate handling when appropriate. Never tell users to open, dismantle, crush, cut, puncture, burn, or put electronics or batteries in household trash or curbside recycling. For lithium batteries: warn against heat, water, pressure, short circuits, or attempting removal if swollen, leaking, hot, or damaged; advise keeping away from flammables and contacting local hazardous-waste services or a qualified recycler. Do not provide a precise facility address or assert local legal rules because no location is provided. This app only identifies and guides; it never physically handles waste.`,
        },
        {
          role: "user",
          content: [
            { type: "text", text: "Identify the visible item and provide safe, general recycling guidance in the required JSON shape." },
            { type: "image_url", image_url: { url: `data:${mime};base64,${base64}`, detail: "high" } },
          ],
        },
      ],
    });
  } catch (error) {
    const status = error instanceof OpenAI.APIError ? error.status : undefined;
    console.error("AI image API request failed", status ? `status ${status}` : "request error");
    if (status === 429) throw new Error("The AI service is busy. Wait a moment and try again.");
    if (error instanceof Error && error.message.includes("baseURL")) {
      throw new Error("The AI service connection is not configured correctly yet.");
    }
    throw new Error("The AI service could not analyze this image right now. Please try again.");
  }
  const content = result.choices[0]?.message?.content;
  if (!content) throw new Error("The AI returned an empty result. Please try again.");

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("The AI result could not be read. Please try again.");
  }
  return validateAnalysis(parsed);
}
