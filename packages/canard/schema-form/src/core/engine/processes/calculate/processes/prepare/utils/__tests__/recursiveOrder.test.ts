import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

const number = { type: 'number' };
const refer = (name: string) => ({ $ref: '#/$defs/' + name });
const P = refer('P');
const active = { controls: { active: '/on === 1' } };

/** What the levels hold where nothing is given but how many there are. */
const nest = (levels: number): object => ({ next: levels > 1 ? nest(levels - 1) : null });

/** Read the default of `x` at six levels of `P`, which pieces declare, below a field or at the root. */
const readLevels = (pieces: readonly object[], definitions: object, start: 'root' | 'field') => {
  const isField = start === 'field';
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { on: number, ...(isField && { p: P }) },
      ...(!isField && { allOf: [P] }),
      $defs: { ...definitions, P: { allOf: pieces } },
    } as unknown as AuthoredSchema,
    defaultValue: (isField ? { on: 1, p: nest(6) } : { on: 1, ...nest(6) }) as never,
  });
  return Array.from({ length: 6 }, (_, level) =>
    root.find(`${isField ? '/p' : ''}${'/next'.repeat(level)}/x`)!.value,
  );
};

// The piece that comes last wins at every level: each of them compares what its place tells of all three.
it.each([
  ['EEL', 2],
  ['ELE', 1],
  ['LEE', 1],
])('lets the same piece of %s win at every level of a recursion', (order, winner) => {
  const L = { properties: { x: { ...number, default: 2 } } };
  const pieces = [...order].map((name) => (name === 'E' ? refer('E') : L));
  for (const start of ['field', 'root'] as const)
    for (const [piece, next] of [
      [active, P],
      [{}, { ...P, ...active }],
    ]) {
      const E = { properties: { x: { ...number, default: 1 }, next }, ...piece };
      expect(readLevels(pieces, { E }, start)).toEqual(Array(6).fill(winner));
    }
});

// Nothing moves `E`, but it begins with the rank of the `E` of the level above, which stands beside the `F` that a condition brings.
it('compares a declaration that nothing moves by what the place tells of the one around it', () => {
  const definitions = {
    E: { properties: { x: { ...number, default: 1 }, next: P }, allOf: [refer('F')] },
    F: { properties: { x: { ...number, default: 2 } }, ...active },
  };
  for (const start of ['field', 'root'] as const)
    expect(readLevels([refer('E'), refer('E'), refer('F')], definitions, start)).toEqual(Array(6).fill(2));
});
