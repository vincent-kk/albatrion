/**
 * The property order of a projection with no authored `propertyOrder`. Owned by the engine, never the package-wide
 * EMPTY_ARRAY, so that no internal setting shares an object with what a consumer receives (rule B1).
 */
export const EMPTY_PROPERTY_ORDER: readonly string[] = Object.freeze([]);
