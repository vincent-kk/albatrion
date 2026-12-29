import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../../../../foundations/types/jsonSchema';

const NUMBER = { type: 'number' };
const CLOSED = { controls: { active: '/g === 1' } };
/** Takes the tag 2 alone, where its branch takes 1 and 2. */
const NARROW = { type: 'object', properties: { kind: { const: 2 } } };

/** Open a form with the tag 1, whose branch has a piece that takes 2 alone. */
const open = (piece: object, $defs: object = {}) =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs,
      properties: {
        g: NUMBER,
        p: {
          type: 'object',
          controls: { discriminator: 'kind' },
          oneOf: [
            {
              properties: {
                kind: { ...NUMBER, enum: [1, 2] },
                x: { ...NUMBER, default: 9 },
              },
              allOf: [piece],
            },
          ],
        },
      },
    } as AuthoredSchema,
    defaultValue: { g: 0, p: { kind: 1 } } as never,
  }).outputValue;

/** Every output is the answer of the Lean model. */
it.each([
  ['the piece', { ...NARROW, ...CLOSED }, {}],
  ['its target', { $ref: '#/$defs/D' }, { D: { ...NARROW, ...CLOSED } }],
  ['the reference', { $ref: '#/$defs/D', ...CLOSED }, { D: NARROW }],
  [
    'the middle of a chain',
    { $ref: '#/$defs/E' },
    { E: { $ref: '#/$defs/D', ...CLOSED }, D: NARROW },
  ],
  [
    'the end of a chain',
    { $ref: '#/$defs/E' },
    { E: { $ref: '#/$defs/D' }, D: { ...NARROW, ...CLOSED } },
  ],
])('does not narrow a tag by a piece with a condition at %s', (_, piece, $defs) => {
  expect(open(piece, $defs)).toEqual({ g: 0, p: { kind: 1, x: 9 } });
});

it('narrows a tag by a piece that always applies, in place and by a reference', () => {
  expect(open(NARROW)).toEqual({ g: 0, p: { kind: 1 } });
  expect(open({ $ref: '#/$defs/D' }, { D: NARROW })).toEqual({ g: 0, p: { kind: 1 } });
});
