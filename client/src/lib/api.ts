export type WasteCategory =
  | "Battery"
  | "Phone or tablet"
  | "Computer or accessory"
  | "Display or monitor"
  | "Cable or charger"
  | "Small appliance"
  | "Large appliance"
  | "Other electronics"
  | "Not e-waste"
  | "Uncertain";

export type RecyclingStatus =
  | "recyclable"
  | "special-handling"
  | "reuse-first"
  | "not-e-waste"
  | "uncertain";

export type ConfidenceLevel = "low" | "medium" | "high";

export type WasteAnalysis = {
  itemName: string;
  category: WasteCategory;
  status: RecyclingStatus;
  confidence: ConfidenceLevel;
  whatISee: string;
  nextSteps: string[];
  safetyNotes: string[];
  whereToTake: string;
  locationNote: string;
};

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that image. Try another photo."));
    reader.onload = () => typeof reader.result === "string"
      ? resolve(reader.result)
      : reject(new Error("Could not read that image. Try another photo."));
    reader.readAsDataURL(file);
  });
}

export async function analyzeWasteImage(file: File): Promise<WasteAnalysis> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a JPG, PNG, or WebP image.");
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new Error("That image is too large. Choose one under 6 MB.");
  }

  const imageDataUrl = await fileToDataUrl(file);
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageDataUrl }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || "The image could not be analyzed. Please try again.");
  }
  return payload.analysis as WasteAnalysis;
}
