/** The root of a document, then any number of pieces of it written in place. */
const ROOT_PIECE = /^#(?:\/(?:(?:allOf|oneOf|anyOf)\/\d+|then|else))*$/;

/**
 * Tell whether an authored location describes the value of the form itself: the root, or a piece of it. The form needs a
 * stated type, so what such a location holds below it is no evidence for one, with or without a condition.
 * @param schemaPath - The location.
 */
export const describesRoot = (schemaPath: string): boolean =>
  ROOT_PIECE.test(schemaPath);
