import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../../../foundations/types/jsonSchema';

const number = { type: 'number' };
const names = { properties: { x: number } };
const when = (name: string, piece: object) => ({
  ...piece,
  controls: { active: `/${name} === 1` },
});

/** Open a field `p` with 5, turn the condition of the piece the other way and read both nodes. */
const turn = (p: object, name: string, first: number) => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { g: number, h: number, p },
    } as AuthoredSchema,
    defaultValue: { [name]: first, p: 5 } as never,
  }) as FieldNode;
  const read = () => {
    const { type, strategy, value } = root.find('/p')!;
    return [type, strategy, value];
  };
  const before = read();
  root.find('/' + name)!.setValue((1 - first) as never);
  return [before, read()];
};

const shownAs = (type: string, strategy: string) => [type, strategy, 5];

it.each<[string, object, string, number, string]>([
  ['a stated type', { allOf: [when('g', number), names] }, 'g', 1, 'number'],
  [
    'a stated type of several kinds',
    { allOf: [when('g', { type: ['number', 'string'] }), names] },
    'g',
    1,
    'union',
  ],
  ['literals', { enum: [5, 6], allOf: [when('h', names)] }, 'h', 0, 'number'],
  [
    'literals of a piece',
    { allOf: [when('h', names), { const: 5 }] },
    'h',
    0,
    'number',
  ],
])(
  'shows the input of %s while it applies and no container does',
  (_, p, name, first, type) => {
    expect(turn(p, name, first)).toEqual([
      shownAs(type, 'terminal'),
      shownAs('object', 'branch'),
    ]);
  },
);

it.each<[string, object, string]>([
  // The names are always declared, so their fields may appear at any time.
  ['literals', { ...names, allOf: [when('g', { enum: [5, 6] })] }, 'object'],
  ['literals of several kinds', { enum: [5, 'a'], allOf: [when('g', names)] }, 'object'],
])('keeps the container beside %s', (_, p, type) => {
  expect(turn(p, 'g', 0)).toEqual([
    shownAs(type, 'branch'),
    shownAs(type, 'branch'),
  ]);
});
