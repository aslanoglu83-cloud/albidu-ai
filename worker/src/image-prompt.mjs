/**
 * Put the strongest facial identity anchors first for FLUX multi-reference input.
 * UI order remains: person 1 full, person 2 full, person 1 face, person 2 face.
 * Model order becomes: person 1 face, person 2 face, person 1 full, person 2 full.
 */
export function orderImageReferences(referenceImages) {
  if (!Array.isArray(referenceImages) || referenceImages.length < 1 || referenceImages.length > 4) {
    throw new RangeError("Reference images must contain between one and four items.");
  }
  if (referenceImages.length === 3) {
    return [referenceImages[2], referenceImages[0], referenceImages[1]];
  }
  if (referenceImages.length === 4) {
    return [referenceImages[2], referenceImages[3], referenceImages[0], referenceImages[1]];
  }
  return [...referenceImages];
}

/**
 * Build a FLUX.2 Klein prompt using Cloudflare's documented zero-based image references.
 * Face close-ups are deliberately assigned the first model slots.
 */
export function buildImageReferencePrompt(scenePrompt, referenceCount) {
  if (typeof scenePrompt !== "string" || !scenePrompt.trim()) {
    throw new TypeError("A non-empty scene prompt is required.");
  }
  if (!Number.isInteger(referenceCount) || referenceCount < 1 || referenceCount > 4) {
    throw new RangeError("Reference count must be between one and four.");
  }

  const identity = [];
  if (referenceCount === 1) {
    identity.push(
      "Image 0 is the full/context reference for person 1.",
      "Preserve this person's recognizable facial identity and appearance as closely as the model allows."
    );
  } else if (referenceCount === 2) {
    identity.push(
      "Image 0 is person 1's full/context reference. Image 1 is person 2's full/context reference.",
      "Preserve the two distinct people and never swap, merge, duplicate or replace either person."
    );
  } else if (referenceCount === 3) {
    identity.push(
      "There are exactly two distinct people in the scene.",
      "Image 0 is the authoritative close-up facial identity reference for person 1.",
      "Image 1 is person 1's full/context reference. Image 2 is person 2's full/context reference.",
      "For person 1, derive facial details from Image 0; use Image 1 only for body, proportions, hair silhouette, clothing and general context.",
      "Keep person 1 and person 2 distinct. Never transfer facial features between them or replace either with a lookalike."
    );
  } else {
    identity.push(
      "There are exactly two distinct people in the scene.",
      "Image 0 is the authoritative close-up facial identity reference for person 1.",
      "Image 1 is the authoritative close-up facial identity reference for person 2.",
      "Image 2 is person 1's full/context reference. Image 3 is person 2's full/context reference.",
      "For facial identity, Images 0 and 1 are the primary and authoritative references. Images 2 and 3 are for body, proportions, hair silhouette, clothing and general context only.",
      "Match person 1 only to Image 0 and Image 2. Match person 2 only to Image 1 and Image 3.",
      "Preserve each person's own face separately: facial shape, eyes, eyebrows, nose, lips, jawline, ears, hairline, skin tone and distinctive visible features.",
      "Never swap, blend, merge, duplicate or transfer facial features between the two people. Never replace either person with a lookalike, generic model or invented face."
    );
  }

  identity.push(
    "Do not beautify, de-age, stylize, idealize or redesign the faces. Do not invent facial details that conflict with the close-up identity references.",
    "Identity continuity is more important than the requested scene, pose, clothing, lighting, camera angle or artistic style. If they conflict, adapt the scene and composition; do not change the faces.",
    "Create this requested scene with the referenced person or people: " + scenePrompt.trim()
  );
  return identity.join("\n");
}
