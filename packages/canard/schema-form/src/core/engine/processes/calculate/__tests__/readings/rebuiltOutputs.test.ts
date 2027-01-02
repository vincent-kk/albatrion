import { expect, it } from 'vitest';

import { rebuildAnswerForm } from './fixtures/rebuildAnswerForm';

const number = { type: 'number' };
const active = (condition: string) => ({ controls: { active: condition } });
/** A place whose rows or names only a fragment declares, read whole by the condition of `q`. */
const offering = (place: object, offered: object) => ({
  type: 'object',
  properties: {
    on: number,
    place,
    q: { ...number, ...active('../place !== undefined') },
  },
  allOf: [{ ...active('/on !== 1'), properties: { place: offered } }],
});

it.each([
  [
    'a list whose new row goes to a field that cannot read it',
    offering({ type: 'array' }, { type: 'array', items: number }),
    { on: 2 },
    [{ set: ['place', [[4, 1]]] }],
  ],
  [
    'an object whose name goes to a field that cannot read it',
    offering({ type: 'object' }, { type: 'object', properties: { v: number } }),
    { on: 2, place: { v: 'bad' } },
    [],
  ],
  [
    'a position in a row that becomes a list',
    {
      type: 'object',
      properties: { on: number, q: { ...number, ...active('/r/0/0 === 2') } },
      allOf: [
        {
          ...active('/on === 0'),
          properties: {
            r: {
              type: 'array',
              items: { type: 'object', properties: { v: number } },
            },
          },
        },
        {
          ...active('/on === 1'),
          properties: {
            r: { type: 'array', items: { type: 'array', items: number } },
          },
        },
      ],
    },
    { on: 0, r: [{ v: 1 }] },
    [{ set: ['on', 1] }, { set: [['r', 0], [2]] }],
  ],
])(
  'leaves no reader with a former value of %s',
  (name, schema, initial, steps) => {
    const { inputs, differences } = rebuildAnswerForm({
      name,
      schema,
      initial,
      steps,
      reads: [],
    });
    expect(inputs).toBe(steps.length + 1);
    expect(differences).toEqual([]);
  },
);
