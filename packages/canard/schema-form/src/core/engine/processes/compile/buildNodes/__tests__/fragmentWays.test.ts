import { expect, it } from 'vitest';

import type { BlueprintGate } from '../../../../structures/blueprint';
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

it('publishes the conditions of a holder in place of the one that stands for them while its ways are collected', () => {
  const active = (condition: string) => ({ controls: { active: condition } });
  const { fragments, nodes } = blueprint({
    type: 'object',
    properties: {
      a: number,
      p: {
        type: 'object',
        allOf: [
          { ...active('../a === 1'), $ref: '#/$defs/D' },
          { ...active('../a === 2'), $ref: '#/$defs/D' },
        ],
      },
    },
    $defs: {
      D: { ...active('../a !== 3'), $ref: '#/$defs/E' },
      E: { allOf: [{ ...active('../a !== 4'), properties: { x: number } }] },
    },
  });
  const list = (gates: readonly BlueprintGate[]): string[] =>
    gates.flatMap(({ kind, condition }) =>
      kind === 'ways' ? [`way ${condition.id}`, ...condition.lists.flatMap(list)] : [String(condition)],
    );
  const declarations = nodes.flatMap((node) => node.declarations);
  const published = [...fragments, ...declarations, ...fragments.flatMap(({ ways }) => ways)];
  // The one that only stands for others has no number and no list.
  expect(published.filter(({ gates }) => list(gates).includes('way -1'))).toEqual([]);
  const piece = declarations.find(({ schemaPath }) => schemaPath === '#/$defs/E/allOf/0')!;
  expect(list(piece.gates).filter((condition) => !condition.startsWith('way'))).toEqual([
    '../a === 1',
    '../a === 2',
    '../a !== 3',
    '../a !== 4',
  ]);
});
