import type { WasteAnalysis, WasteCategory, RecyclingStatus } from "./api";

type Prediction = { label: string; score: number };
type ImageClassifier = (
  image: string,
  options?: { top_k?: number },
) => Promise<Prediction[]>;
type ItemKind =
  | "battery"
  | "phone"
  | "computer"
  | "display"
  | "cable"
  | "small-appliance"
  | "large-appliance"
  | "other-electronics";

const MODEL_ID = "onnx-community/mobilenetv4_conv_small.e2400_r224_in1k";
let classifierPromise: Promise<ImageClassifier> | null = null;

async function loadClassifier(): Promise<ImageClassifier> {
  if (!classifierPromise) {
    classifierPromise = (async () => {
      const { pipeline } = await import("@huggingface/transformers");
      return pipeline("image-classification", MODEL_ID, {
        dtype: "q8",
      }) as unknown as ImageClassifier;
    })().catch((error) => {
      classifierPromise = null;
      throw error;
    });
  }
  return classifierPromise;
}

function kindFromLabel(label: string): ItemKind | null {
  const name = label.toLowerCase();
  if (/\bbattery\b/.test(name)) return "battery";
  if (/(cellular telephone|cellular phone|cellphone|mobile phone|smartphone|cell phone)/.test(name)) return "phone";
  if (/(monitor|television|television receiver|screen)/.test(name)) return "display";
  if (/(printer|scanner)/.test(name)) return "other-electronics";
  if (/(laptop|notebook computer|desktop computer|computer keyboard|computer mouse|modem)/.test(name)) return "computer";
  if (/(power cord|power cable|charging cable|charger|adapter)/.test(name)) return "cable";
  if (/(refrigerator|washing machine|dishwasher|clothes dryer)/.test(name)) return "large-appliance";
  if (/(microwave|toaster|blender|electric fan|hair dryer|vacuum cleaner|coffee maker)/.test(name)) return "small-appliance";
  if (/(remote control|telephone|radio|loudspeaker|speaker|digital camera|cassette player|cd player|ipod)/.test(name)) {
    return "other-electronics";
  }
  return null;
}

function categoryFor(kind: ItemKind): WasteCategory {
  switch (kind) {
    case "battery": return "Battery";
    case "phone": return "Phone or tablet";
    case "computer": return "Computer or accessory";
    case "display": return "Display or monitor";
    case "cable": return "Cable or charger";
    case "small-appliance": return "Small appliance";
    case "large-appliance": return "Large appliance";
    case "other-electronics": return "Other electronics";
  }
}

function itemNameFor(kind: ItemKind, label: string): string {
  const name = label.toLowerCase();
  if (kind === "computer" && name.includes("laptop")) return "Possible laptop";
  if (kind === "computer" && name.includes("desktop")) return "Possible desktop computer";
  if (kind === "computer" && name.includes("keyboard")) return "Possible computer keyboard";
  if (kind === "computer" && name.includes("mouse")) return "Possible computer mouse";
  if (kind === "display" && name.includes("television")) return "Possible television";
  if (kind === "display") return "Possible display or monitor";
  if (kind === "battery") return "Possible battery";
  if (kind === "phone") return "Possible phone";
  if (kind === "computer") return "Possible computer or accessory";
  if (kind === "cable") return "Possible cable or charger";
  if (kind === "small-appliance") return "Possible small appliance";
  if (kind === "large-appliance") return "Possible large appliance";
  return "Possible electronic item";
}

function confidenceFor(score: number): WasteAnalysis["confidence"] {
  if (score >= 0.75) return "high";
  if (score >= 0.35) return "medium";
  return "low";
}

function guidanceFor(kind: ItemKind, prediction: Prediction): WasteAnalysis {
  const category = categoryFor(kind);
  const confidence = confidenceFor(prediction.score);
  const whatISee = `The general object model’s top label is “${prediction.label}” (${Math.round(prediction.score * 100)}% model score). This is not a validated e-waste identification.`;
  const common = {
    itemName: itemNameFor(kind, prediction.label),
    category,
    status: "recyclable" as RecyclingStatus,
    confidence,
    whatISee,
    whereToTake: "Check a certified electronics recycler, manufacturer take-back program, or retailer collection point.",
    locationNote: "Acceptance and preparation rules vary by location. Confirm with the receiving program before visiting.",
  };

  switch (kind) {
    case "battery":
      return {
        ...common,
        status: "special-handling",
        nextSteps: [
          "Do not place loose batteries in household recycling or trash.",
          "Use a dedicated battery drop-off or an approved household hazardous-waste program.",
          "Keep the battery dry and separate from metal objects while awaiting drop-off.",
        ],
        safetyNotes: ["If swollen, leaking, hot, or damaged, do not charge, puncture, or handle it unnecessarily; contact your local waste authority for instructions."],
      };
    case "phone":
      return {
        ...common,
        status: "special-handling",
        nextSteps: [
          "If it still works, consider repair, resale, or donation first.",
          "Back up and erase personal data before handing it over, if it is safe to power on.",
          "Use a retailer take-back or certified electronics recycler; do not open the device.",
        ],
        safetyNotes: ["Phones contain batteries. Do not crush, puncture, or dismantle the device."],
      };
    case "computer":
      const hasStorage = /(laptop|notebook computer|desktop computer)/.test(prediction.label.toLowerCase());
      return {
        ...common,
        nextSteps: [
          "Consider repair, reuse, or donation if the item still works.",
          ...(hasStorage ? ["Back up and securely erase personal data before donating or recycling the computer."] : []),
          "Check the receiver’s rules for accessories, cables, and data-storage devices.",
        ],
        safetyNotes: ["Do not dismantle the device just to prepare it for recycling."],
      };
    case "display":
      return {
        ...common,
        status: "special-handling",
        nextSteps: [
          "Keep the screen intact and avoid breaking or dismantling it.",
          "Ask a certified electronics recycler or manufacturer about display take-back.",
          "Confirm whether the program accepts this screen type before transport.",
        ],
        safetyNotes: ["Some older displays may contain hazardous materials. Do not break the screen."],
      };
    case "cable":
      return {
        ...common,
        nextSteps: [
          "Reuse or donate working cables and chargers when possible.",
          "Ask an electronics recycler whether it accepts cables and chargers.",
          "Do not put them in curbside recycling unless your local program explicitly accepts them.",
        ],
        safetyNotes: [],
      };
    case "small-appliance":
      return {
        ...common,
        nextSteps: [
          "Consider repair, reuse, or donation if it still works.",
          "Check local rules for small electrical appliances; they may use a separate drop-off.",
          "Do not cut cords or open the appliance to prepare it.",
        ],
        safetyNotes: ["Unplug the appliance before moving it. Do not handle damaged wiring."],
      };
    case "large-appliance":
      return {
        ...common,
        status: "special-handling",
        nextSteps: [
          "Check for a retailer or manufacturer take-back option.",
          "Ask your local waste authority about appliance collection or an approved facility.",
          "Do not remove refrigerants, wiring, or other components yourself.",
        ],
        safetyNotes: ["Large appliances can contain hazardous components and may need special collection."],
      };
    case "other-electronics":
      return {
        ...common,
        nextSteps: [
          "Consider repair, reuse, or donation if it still works.",
          "Ask a certified electronics recycler or retailer about take-back.",
          "Confirm local acceptance rules before dropping it off.",
        ],
        safetyNotes: ["Do not open the item or remove internal batteries."],
      };
  }
}

function uncertainGuidance(prediction?: Prediction): WasteAnalysis {
  const labelText = prediction
    ? `The general object model’s top guess is “${prediction.label},” but it cannot confirm whether the item is e-waste.`
    : "The general object model could not find a clear match. It is not trained to determine whether an item is e-waste.";

  return {
    itemName: "Uncertain item",
    category: "Uncertain",
    status: "uncertain",
    confidence: "low",
    whatISee: labelText,
    nextSteps: [
      "Try a clear photo of the whole item, with labels or ports visible.",
      "If it is electronic, check a certified e-waste recycler or retailer take-back program.",
      "Ask your local waste authority if you are unsure how to handle it.",
    ],
    safetyNotes: ["Do not dismantle or place an unidentified electronic item in household recycling.", "If a battery is swollen, leaking, or unusually hot, do not charge or puncture it; contact your local waste authority."],
    whereToTake: "Check with your local waste authority, a certified electronics recycler, or a retailer take-back program.",
    locationNote: "This general model cannot verify the item or local acceptance rules.",
  };
}

export async function analyzeWasteImage(file: File): Promise<WasteAnalysis> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a JPG, PNG, or WebP image.");
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new Error("That image is too large. Choose one under 6 MB.");
  }

  try {
    const classifier = await loadClassifier();
    const objectUrl = URL.createObjectURL(file);
    try {
      const predictions = await classifier(objectUrl, { top_k: 5 });
      const top = predictions[0];
      const kind = top && kindFromLabel(top.label);
      if (!top || !kind || top.score < 0.2) return uncertainGuidance(top);
      return guidanceFor(kind, top);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Choose")) throw error;
    if (error instanceof Error && error.message.startsWith("That image")) throw error;
    throw new Error("The local image model could not load. Check your connection and try again.");
  }
}
