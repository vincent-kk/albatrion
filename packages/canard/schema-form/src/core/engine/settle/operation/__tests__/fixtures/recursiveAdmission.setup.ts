
/**
 * Declare a recursive property through the base shape or through its gated fragment.
 * @param active - The fragment's condition on the parent object
 * @param hasBase - Whether the base shape already declares the property
 * @returns A self-referential object schema
 */
export function recursiveSchema(active: string, hasBase = true) {
  const next = { $ref: '#/$defs/node' };
  return {
    $ref: '#/$defs/node',
    $defs: {
      node: {
        type: 'object',
        properties: { kind: { type: 'string' }, ...(hasBase && { next }) },
        allOf: [
          {
            controls: { active },
            properties: { next: hasBase ? { maxProperties: 1 } : next },
          },
        ],
      },
    },
  };
}

/** Operation settings for the independent settlements. */
export const options = { disableAutomaticWrites: false, unsetOnInactive: false };
