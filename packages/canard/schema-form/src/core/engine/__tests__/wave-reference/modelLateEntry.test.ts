import { describe, expect, it } from 'vitest';

import { type ModelCase, number, replayModelCase } from './fixtures/modelCase';

/** A number that takes 5 while the form's `on` is 1. */
const lateChild = {
  type: 'number',
  default: 5,
  controls: { active: '/on === 1' },
};
const record = (properties: object) => ({ type: 'object', properties });
const direct = record({ on: number, o: record({ y: lateChild }) });
const calculated = record({
  x: number,
  on: { type: 'number', controls: { derived: '../x' } },
  o: record({ y: lateChild }),
});
const rows = record({
  on: number,
  rows: { type: 'array', items: record({ y: lateChild }) },
});
const watch = [['o'], ['o', 'y']];
const opened = [
  [undefined, 'off'],
  [{ y: 5 }, 5],
];
const watchRow = [['rows'], ['rows', 0, 'y']];

describe('a child that enters below a parent without a value (Contract/LateEntry.lean)', () => {
  it.each<[string, Omit<ModelCase, 'source'>]>([
    [
      'loads',
      {
        schema: direct,
        initial: { on: 1 },
        watch,
        steps: [],
        rows: [opened[1]!],
      },
    ],
    [
      'enters through a default of its condition',
      {
        schema: record({
          on: { type: 'number', default: 1 },
          o: record({ y: lateChild }),
        }),
        initial: {},
        watch,
        steps: [],
        rows: [opened[1]!],
      },
    ],
    [
      'enters through a direct write',
      {
        schema: direct,
        initial: { on: 0 },
        watch,
        steps: [{ set: ['on', 1] }],
        rows: opened,
      },
    ],
    [
      'enters through a merge',
      {
        schema: direct,
        initial: { on: 0 },
        watch,
        steps: [{ merge: { on: 1 } }],
        rows: opened,
      },
    ],
    [
      'enters through an overwrite',
      {
        schema: direct,
        initial: { on: 0 },
        watch,
        steps: [{ overwrite: { on: 1 } }],
        rows: opened,
      },
    ],
    [
      'enters through a calculation',
      {
        schema: calculated,
        initial: { x: 0 },
        watch,
        steps: [{ set: ['x', 1] }],
        rows: opened,
      },
    ],
    [
      'fills a cleared row and no removed one',
      {
        schema: rows,
        initial: { on: 0, rows: [{}, {}] },
        watch: watchRow,
        steps: [
          { set: [['rows', 0], undefined] },
          { remove: ['rows', 1] },
          { set: ['on', 1] },
        ],
        rows: [
          [[{}, {}], 'off'],
          [[undefined, {}], 'off'],
          [[undefined], 'off'],
          [[{ y: 5 }], 5],
        ],
      },
    ],
    [
      'takes its default again only after it left',
      {
        schema: direct,
        initial: { on: 1 },
        watch,
        steps: [
          { set: ['o', undefined] },
          { set: ['on', 0] },
          { set: ['on', 1] },
        ],
        rows: [
          [{ y: 5 }, 5],
          [undefined, undefined],
          [undefined, 'off'],
          [{ y: 5 }, 5],
        ],
      },
    ],
    [
      'creates no parent without a default',
      {
        schema: record({
          on: number,
          o: record({ y: { type: 'number', controls: lateChild.controls } }),
        }),
        initial: { on: 0 },
        watch,
        steps: [{ set: ['on', 1] }],
        rows: [
          [undefined, 'off'],
          [undefined, undefined],
        ],
      },
    ],
    [
      'creates every parent it needs and refills no sibling that stayed',
      {
        schema: record({
          on: number,
          o: record({
            p: record({ x: { type: 'number', default: 7 }, y: lateChild }),
          }),
        }),
        initial: { on: 0 },
        watch: [['o'], ['o', 'p', 'x'], ['o', 'p', 'y']],
        steps: [{ set: ['o', undefined] }, { set: ['on', 1] }],
        rows: [
          [{ p: { x: 7 } }, 7, 'off'],
          [undefined, undefined, 'off'],
          [{ p: { y: 5 } }, undefined, 5],
        ],
      },
    ],
    [
      'enters outside the array whose edit opens it',
      {
        schema: record({
          rows: { type: 'array', items: { type: 'string' } },
          o: record({
            y: {
              type: 'number',
              default: 5,
              controls: { active: '(/rows)?.length === 1' },
            },
          }),
        }),
        initial: { rows: [] },
        watch,
        steps: [{ push: ['rows', 'b'] }],
        rows: opened,
      },
    ],
  ])('%s', (title, modelCase) => {
    const source = 'Blueprint/Contract/LateEntry.lean ' + title;
    expect(replayModelCase({ source, ...modelCase })).toStrictEqual(
      modelCase.rows,
    );
  });
});
