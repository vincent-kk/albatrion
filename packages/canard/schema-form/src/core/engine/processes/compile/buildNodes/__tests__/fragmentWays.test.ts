import { expect, it } from 'vitest';

import { blueprint } from '../../compile';

const number = { type: 'number' };

it('names what brings a fragment to its field, and tells a target from a piece and a field', () => {
  const { fragments } = blueprint({
    type: 'object',
    properties: {
      p: {
        $ref: '#/$defs/D',
        title: 'use',
        allOf: [{ properties: { x: number } }],
      },
    },
    $defs: { D: { type: 'object', allOf: [{ title: 'piece' }] } },
  });
  const ways = fragments.map((fragment) => [
    fragment.schemaPath,
    ...fragment.ways.map(({ holderId, isTarget }) => [
      fragments[holderId].schemaPath,
      isTarget === true,
    ]),
  ]);
  const use = '#/properties/p';
  expect(ways).toEqual([
    ['#'],
    [use, ['#', false]],
    ['#/$defs/D', [use, true]],
    ['#/$defs/D/allOf/0', ['#/$defs/D', false]],
    [`${use}/allOf/0`, [use, false]],
    [`${use}/allOf/0/properties/x`, [`${use}/allOf/0`, false]],
  ]);
});
