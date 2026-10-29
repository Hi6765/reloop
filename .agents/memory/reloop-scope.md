---
name: ReLoop scope and accuracy
description: Product boundary and accuracy-claim requirement for the e-waste image guidance app.
---

ReLoop identifies e-waste from user-provided photos and explains possible recycling or safe-disposal routes. It does not physically handle waste, dismantle items, collect them, or arrange pickup.

The user chose a general in-browser image classifier instead of connecting an external vision provider. It may recognize common objects and map them to cautious, fixed guidance, but it is not e-waste-specific.

**Why:** The user clarified that the product is for recognizing e-waste and explaining how to recycle it, not actually doing the recycling.

**How to apply:** Keep the product as an informational image-guidance tool, retain photos in the browser, and label uncertain results. A 95% accuracy figure is a target only; do not claim it until measured against a representative, labeled validation set.
