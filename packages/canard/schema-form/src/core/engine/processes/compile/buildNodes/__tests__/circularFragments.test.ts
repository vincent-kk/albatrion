import { describe, expect, it } from 'vitest';

import { blueprint } from '../../compile';

type AuthoredSchema = Parameters<typeof blueprint>[0];

const number = { type: 'number' };
const refer = (name: string) => ({ $ref: `#/$defs/${name}` });
/** Ways for one definition to bring the next one to the same field. */
const FRAGMENTS: Readonly<Record<string, (next: object) => object>> = {
  $ref: (next) => ({ ...next, title: 'beside' }),
  allOf: (next) => ({ allOf: [next] }),
  'allOf under a condition': (next) => ({
    allOf: [{ controls: { active: './x === 1' }, ...next }],
  }),
  oneOf: (next) => ({ oneOf: [next] }),
  'oneOf by a tag': (next) => ({
    controls: { discriminator: 'k' },
    oneOf: [{ ...next, properties: { k: { const: 1 } } }],
  }),
  anyOf: (next) => ({ anyOf: [next, {}] }),
  then: (next) => ({ if: { required: ['x'] }, then: next }),
  else: (next) => ({ if: { required: ['x'] }, else: next }),
};
/** Definitions in a circle, `D0` first, each bringing the next one in one way. */
const define = (count: number, lead: (next: object) => object) =>
  Object.fromEntries(
    Array.from({ length: count }, (_, at) => [
      `D${at}`,
      {
        type: ['object', 'null'],
        properties: { x: number, k: number },
        ...lead(refer(`D${(at + 1) % count}`)),
      },
    ]),
  );
const analyze = (definitions: object) => () =>
  blueprint({
    type: 'object',
    properties: { p: refer('D0') },
    $defs: definitions,
  } as AuthoredSchema);

describe.each(Object.entries(FRAGMENTS))(
  'a definition that comes back to its own field by %s',
  (way, lead) => {
    it('is refused with the definitions of the circle, one, two or three', () => {
      // A fragment cannot state a tag of its own, so only one definition can come back by a tag.
      const longer = way === 'oneOf by a tag' ? [] : [['D0', 'D1'], ['D0', 'D1', 'D2']];
      for (const names of [['D0'], ...longer]) {
        const circle = [...names, 'D0'].map((name) => `#/$defs/${name}`);
        expect(analyze(define(names.length, lead))).toThrow(
          expect.objectContaining({
            code: 'JSON_SCHEMA_ERROR.CIRCULAR_FRAGMENT',
            message: expect.stringContaining(circle.join(' > ')),
            details: expect.objectContaining({
              schemaPath: expect.stringMatching(
                new RegExp(`^#/\\$defs/${names.at(-1)}(/|$)`),
              ),
              circle,
            }),
          }),
        );
      }
    });
  },
);

it('stays open where a property or a row lies between, whatever fragments bring it', () => {
  const nullable = { type: ['object', 'null'] };
  for (const [name, lead] of Object.entries(FRAGMENTS)) {
    if (name === '$ref') continue;
    for (const hold of [
      (next: object) => ({ properties: { next } }),
      (next: object) => ({
        properties: { rows: { type: 'array', items: next } },
      }),
    ]) {
      const D0 = { ...nullable, properties: { x: number, k: number }, ...lead(hold(refer('D0'))) };
      expect(analyze({ D0 })).not.toThrow();
    }
  }
});

it('leaves the schema of an `if` to the validator', () => {
  const D0 = {
    type: ['object', 'null'],
    properties: { x: number },
    if: refer('D0'),
    then: { properties: { y: number } },
  };
  expect(analyze({ D0 })).not.toThrow();
});
