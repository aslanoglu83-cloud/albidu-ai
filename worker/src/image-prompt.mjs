/**
 * Build a FLUX.2 Klein prompt using BFL's documented one-based image references.
 * Multipart fields remain input_image_0..3; in prompt prose they are Image 1..4.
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
        "Use Image 1 as the identity reference for the one person in the scene.",
        "Keep this same person's recognizable face and identity: facial structure, eyes, nose, mouth, apparent age, skin tone and hairstyle.",
        "Do not replace the person with a lookalike, generic model or invented face. Do not beautify, de-age or redesign the face."
      ]
    : [
        "There are exactly two distinct people. Preserve the identity of each person separately.",
        "Image 1 is person 1's full/context reference. Image 2 is person 2's full/context reference.",
        ...(referenceCount >= 3 ? ["Image 3 is a close-up of person 1's face. Use it only to refine person 1's facial identity."] : []),
        ...(referenceCount === 4 ? ["Image 4 is a close-up of person 2's face. Use it only to refine person 2's facial identity."] : []),
        "Use the two people from Images 1 and 2 as the subjects. Keep person 1 matched only to Image 1 (and Image 3 when present); keep person 2 matched only to Image 2 (and Image 4 when present).",
        "Never swap their faces, mix or transfer facial features, merge identities, duplicate one person, or substitute either person with a lookalike or generic model.",
        "Preserve each person's own facial structure, eyes, nose, mouth, apparent age, skin tone and hairstyle. Do not beautify, de-age or redesign either face."
      ];

  identity.push(
    "Identity continuity is more important than the requested scene, pose, clothing, lighting, camera angle or artistic style. If they conflict, adapt the scene and composition; do not change either person's face or identity.",
    "Create this requested scene with the referenced person or people: " + scenePrompt.trim()
  );
  return identity.join("\n");
}
