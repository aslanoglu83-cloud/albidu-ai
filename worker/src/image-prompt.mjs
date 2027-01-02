/**
 * Compose an identity-first image prompt with explicit reference-slot semantics.
 * Slot order: person 1 full/context, person 2 full/context,
 * person 1 face close-up, person 2 face close-up.
 */
export function buildImageReferencePrompt(scenePrompt, referenceCount) {
  if (typeof scenePrompt !== "string" || !scenePrompt.trim()) {
    throw new TypeError("A non-empty scene prompt is required.");
  }
  if (!Number.isInteger(referenceCount) || referenceCount < 1 || referenceCount > 4) {
    throw new RangeError("Reference count must be between one and four.");
  }
  const identity = referenceCount === 1
    ? [
        "IDENTITY PRIORITY: Use input_image_0 as the one person's identity reference.",
        "Keep that same person's recognizable face: facial structure, eyes, nose, mouth, apparent age, skin tone and hairstyle.",
        "Do not replace the person with a lookalike, generic model or invented face. Do not beautify, de-age or redesign the face."
      ]
    : [
        "IDENTITY PRIORITY — TWO DISTINCT PEOPLE:",
        "input_image_0 is person 1's full/context reference. input_image_1 is person 2's full/context reference.",
        ...(referenceCount >= 3 ? ["input_image_2 is a face close-up of person 1; use it only to refine person 1's face."] : []),
        ...(referenceCount === 4 ? ["input_image_3 is a face close-up of person 2; use it only to refine person 2's face."] : []),
        "Keep both people as two separate, recognizable individuals. Never swap their faces, mix their features, merge identities, duplicate one person, or substitute either person with a lookalike or generic model.",
        "Preserve each person's own facial structure, eyes, nose, mouth, apparent age, skin tone and hairstyle. Do not beautify, de-age or redesign either face."
      ];
  identity.push(
    "CONFLICT RULE: When the requested scene, pose, clothing, lighting or artistic style conflicts with facial identity, preserve facial identity. Adapt the scene, pose, clothing, lighting or composition instead; do not change who the people are.",
    "SCENE REQUEST: " + scenePrompt.trim()
  );
  return identity.join("\n");
}
