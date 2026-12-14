/** Retain each array while removing undefined object keys from a merge patch. */
export const MERGE_REMOVE_UNDEFINED_OPTIONS = Object.freeze({
  arrays: 'retain',
  objectPrototype: 'ordinary',
} as const);
