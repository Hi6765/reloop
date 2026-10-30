---
name: ReLoop scope and accuracy
description: Product boundary and accuracy-claim requirement for the e-waste image guidance app.
---

ReLoop identifies e-waste from user-provided photos and explains possible recycling or safe-disposal routes. It does not physically handle waste, dismantle items, collect them, or arrange pickup.

The user chose xAI for online image analysis. Use the server-side Replit connector so credentials never reach the browser. Uploaded photos are sent to xAI and are not persisted by ReLoop; provider retention and usage charges may apply.

**Why:** The user clarified that ReLoop identifies e-waste and explains recycling options without physically handling waste, and later asked to connect xAI for image detection.

**How to apply:** Keep the product informational, disclose when photos are sent to xAI, avoid storing uploads, and label uncertain results. A 95% accuracy figure is a target only; do not claim it until measured against a representative, labeled validation set.
