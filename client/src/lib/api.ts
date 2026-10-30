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

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that image. Try another photo."));
    reader.onload = () => typeof reader.result === "string"
      ? resolve(reader.result)
      : reject(new Error("Could not read that image. Try another photo."));
    reader.readAsDataURL(blob);
  });
}

async function convertWebpToJpeg(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Could not read that image. Try another photo."));
      element.src = objectUrl;
    });
    const maxSide = 1800;
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not prepare the image. Try a JPG or PNG.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => blob
        ? resolve(blob)
        : reject(new Error("Could not prepare that image. Try a JPG or PNG.")), "image/jpeg", 0.9);
    });
    return blobToDataUrl(jpeg);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function analyzeWasteImage(file: File): Promise<WasteAnalysis> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a JPG, PNG, or WebP image.");
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new Error("That image is too large. Choose one under 6 MB.");
  }

  const imageDataUrl = file.type === "image/webp"
    ? await convertWebpToJpeg(file)
    : await blobToDataUrl(file);

  let response: Response;
  try {
    response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageDataUrl }),
    });
  } catch {
    throw new Error("Could not reach the image-analysis service. Please try again.");
  }

  const payload = await response.json().catch(() => ({})) as {
    analysis?: WasteAnalysis;
    error?: string;
  };
  if (!response.ok) {
    throw new Error(payload.error || "The image could not be analyzed. Please try again.");
  }
  if (!payload.analysis) {
    throw new Error("The analysis service returned an incomplete result. Please try again.");
  }
  return payload.analysis;
}
