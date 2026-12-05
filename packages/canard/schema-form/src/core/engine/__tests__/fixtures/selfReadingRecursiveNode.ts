/** A recursive template whose own condition admits its next child. */
export const selfReadingRecursiveNode = {
  $defs: {
    Node: {
      type: 'object',
      properties: { hasChild: { type: 'boolean' } },
      if: {
        not: {
          properties: { hasChild: { const: false } },
          required: ['hasChild'],
        },
      },
      then: { properties: { child: { $ref: '#/$defs/Node' } } },
    },
  },
  $ref: '#/$defs/Node',
};
