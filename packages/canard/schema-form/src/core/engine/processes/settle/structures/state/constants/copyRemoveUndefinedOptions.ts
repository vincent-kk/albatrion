/** Copy arrays without compacting their positions while removing undefined object keys. */
export const COPY_REMOVE_UNDEFINED_OPTIONS = Object.freeze({
  arrays: 'preserve',
  objectPrototype: 'ordinary',
} as const);
