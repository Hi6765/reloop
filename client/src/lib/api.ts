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
