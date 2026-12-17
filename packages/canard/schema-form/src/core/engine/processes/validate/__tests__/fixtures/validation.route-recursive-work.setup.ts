
/** Recursive hosts reuse the same branch definitions at every occurrence. */
export const schema = {
  type: 'array' as const,
  items: { $ref: '#/$defs/item' },
  $defs: {
    item: {
      type: 'object' as const,
      controls: { discriminator: 'kind' },
      properties: {
        kind: { type: 'string' as const },
        value: { type: 'string' as const },
        children: { type: 'array' as const, items: { $ref: '#/$defs/item' } },
      },
      oneOf: [
        { properties: { kind: { const: 'x' }, value: { minLength: 3 } } },
        { properties: { kind: { const: 'y' }, value: { minLength: 5 } } },
      ],
    },
  },
};
