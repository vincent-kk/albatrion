import { expect, it } from 'vitest';

import type { ModelAnswer } from '../fixtures/modelAnswers';
import { playInDetail } from './fixtures/playInDetail';

/**
 * The model gives no order in which the rows a type cannot read are reported. A row found by the declaration of another
 * type would be reported at another place, and below a recursion a row has that type from another template.
 */
const number = { type: 'number' };
/** Rows that show an object while `on` is 0 and a number while it is 1. */
const box = (value: number, items: object) => ({
  controls: { active: `/on === ${value}` },
  properties: { box: { items } },
});
const level = (next?: object) => ({
  type: 'object',
  properties: {
    v: number,
    ...(next && { next: { ...next, controls: { active: '../v === 1' } } }),
  },
  allOf: [box(0, { properties: { a: number } }), box(1, number)],
});
const link = { $ref: '#/$defs/D' };
/** The recursion, and the same levels written out. */
const FORMS = {
  recursive: [link, { D: level(link) }],
  'written out': [level(level(level(level()))), {}],
} as const;

const rows = [{ a: 1 }, { a: 2 }];
const deep = {
  v: 1,
  box: rows,
  next: { v: 1, box: rows, next: { v: 0, box: rows } },
};

it.each(Object.entries(FORMS))(
  'reports the rows a type cannot read in the order of the fields: %s',
  (name, [item, $defs]) => {
    const played = playInDetail({
      name,
      schema: {
        type: 'object',
        properties: { on: number, list: { type: 'array', items: item } },
        $defs,
      },
      initial: { on: 0, list: [deep, { box: rows }] },
      steps: [{ set: ['on', 1] }, { set: ['on', 0] }, { set: ['on', 1] }],
    } as unknown as ModelAnswer);
    if (typeof played === 'string') throw new Error(played);
    // `next` is declared before the fragments that bring `box`, so the deepest level comes first.
    const places = ['0/next/next', '0/next', '0', '1'].flatMap((place) =>
      [0, 1].map((row) => `/list/${place}/box/${row}`),
    );
    expect(
      played.map(({ reports }) =>
        reports.map((report) => Reflect.get(Object(report), 'path')),
      ),
    ).toEqual([[], places, [], places]);
  },
);
