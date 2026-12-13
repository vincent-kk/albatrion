import {
  JSONPointer as $,
  stripFragment,
} from '@/schema-form/helpers/jsonPointer';

/**
 * Convert canonical form schema addresses to the validator's RFC 6901 contract.
 * @param schemaPath - Authored schema address whose reserved names use form escapes.
 * @returns A fragment-free pointer preserving ordinary percent names and ~ escapes.
 */
export const toStandardSchemaPointer = (schemaPath: string): string => {
  const pointer = stripFragment(schemaPath);
  if (!pointer.includes('%')) return pointer;
  return pointer.replace(
    /\/(%2A|%2E%2E|%2E|%40)(?=\/|$)/g,
    (_, token: string) =>
      $.Separator +
      (token === '%2A'
        ? $.Wildcard
        : token === '%40'
          ? $.Context
          : token === '%2E'
            ? $.Current
            : $.Parent),
  );
};
