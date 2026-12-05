import type { Schema } from '../step-reference/types';

/** A union whose selected layout can reject the source of its other layout. */
export const unionReplacementForm = {
  schema: {
    type: 'object',
    properties: {
      mode: { type: 'string' },
      p: {
        type: ['object', 'array'],
        properties: { x: { type: 'number' } },
        items: { type: 'number' },
      },
    },
    allOf: [
      {
        controls: { active: './mode === "a"' },
        properties: { p: { type: 'array' } },
      },
      {
        controls: { active: './mode === "o"' },
        properties: { p: { type: 'object' } },
      },
    ],
  } satisfies Schema,
  data: { mode: 'a', p: { x: '2', y: 5 } },
};
