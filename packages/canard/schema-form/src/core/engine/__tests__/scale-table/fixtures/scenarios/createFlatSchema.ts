import type { AuthoredSchema } from '../../../../foundations/types/jsonSchema';

/**
 * Build a flat branch for the width, defaults, and listener sweeps.
 * @param fieldCount - Positive number of numbered numeric leaves
 * @param property - Authored definition shared by the numbered leaves
 * @param extra - Fixed fields outside the numbered sweep
 * @returns Schema with stable field names and order
 */
export function createFlatSchema(
  fieldCount: number,
  property: AuthoredSchema = { type: 'number' },
  extra: Record<string, AuthoredSchema> = {},
): AuthoredSchema {
  return {
    type: 'object',
    properties: {
      ...extra,
      ...Object.fromEntries(
        Array.from({ length: fieldCount }, (_, index) => [
          `v${index}`,
          property,
        ]),
      ),
    },
  };
}
