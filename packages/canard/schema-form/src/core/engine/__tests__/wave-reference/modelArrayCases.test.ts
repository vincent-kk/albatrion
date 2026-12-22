import { describe, expect, it } from 'vitest';

import {
  type ModelCase,
  ifOn,
  injecting,
  number,
  replayModelCase,
  whenOn,
} from './fixtures/modelCase';

const rowGate = {
  type: 'object',
  properties: {
    on: number,
    rows: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          k: { type: 'number', default: 5, controls: { active: '/on === 1' } },
        },
      },
    },
  },
};
const switchDoc = {
  type: 'object',
  properties: {
    on: number,
    x: { type: 'number', default: 3, controls: whenOn },
    rows: { type: 'array' },
  },
  if: ifOn,
  then: {
    properties: { rows: { prefixItems: [{ type: 'number', default: 5 }] } },
  },
};
const line = {
  $defs: {
    line: {
      type: 'object',
      properties: {
        q: { type: 'number', default: 2 },
        cost: { type: 'number', controls: { derived: '../q * 10' } },
      },
    },
  },
  type: 'object',
  properties: { rows: { type: 'array', items: { $ref: '#/$defs/line' } } },
};
const lateRows = (source: object, on: object) => ({
  type: 'object',
  properties: {
    source,
    on,
    rows: { type: 'array', options: { terminal: true }, controls: whenOn },
  },
});
const chained = lateRows(
  injecting((value) => (value === undefined ? undefined : { '../on': 1 })),
  injecting((value) => (value === undefined ? undefined : { '../rows': [8] })),
);
const together = lateRows(
  injecting((value) =>
    value === undefined ? undefined : { '../on': 1, '../rows': [value] },
  ),
  number,
);
const arrayEdits = {
  initial: [7],
  watch: [[], [0]],
  steps: [
    { push: [[]] },
    { insert: [[], 0, 3] },
    { remove: [[], 0] },
    { pop: [[]] },
    { clear: [[]] },
    { push: [[]] },
    { set: [[], [4, 6]] },
    { reset: true },
  ],
};
const editedRows = [
  [7],
  [7, undefined],
  [3, 7, undefined],
  [7, undefined],
  [7],
  [],
  [undefined],
  [4, 6],
  [7],
];
const editedFirst = [7, 7, 3, 7, 7, 'off', undefined, 4, 7];

const CASES: readonly ModelCase[] = [
  {
    source: 'Contract/Agreement arrival loaded',
    schema: rowGate,
    initial: { on: 0, rows: [{ k: 9 }] },
    watch: [['on'], ['rows', 0, 'k']],
    steps: [{ set: ['on', 1] }],
    rows: [
      [0, 'off'],
      [1, 9],
    ],
  },
  {
    source: 'Contract/Agreement whole populated',
    schema: {
      type: 'object',
      properties: {
        source: injecting((value) =>
          value === undefined ? undefined : { '../rows': [value] },
        ),
        rows: { type: 'array', options: { terminal: true } },
      },
    },
    initial: { rows: [2] },
    watch: [['source'], ['rows'], ['rows', 0]],
    steps: [{ set: ['source', 7] }],
    rows: [
      [undefined, [2], 'off'],
      [7, [7], 'off'],
    ],
  },
  {
    source: 'Contract/Terminal report',
    schema: switchDoc,
    initial: { on: 0, x: 8, rows: [7] },
    watch: [['on'], ['x'], ['rows'], ['rows', 0]],
    steps: [
      { set: ['on', 1] },
      { set: [['rows', 0], 9] },
      { set: ['on', 0] },
      { set: ['on', 1] },
      { reset: true },
    ],
    rows: [
      [0, 'off', [7], 'off'],
      [1, 8, [5], 5],
      [1, 8, [9], 9],
      [0, 'off', [undefined], 'off'],
      [1, 8, [9], 9],
      [0, 'off', [7], 'off'],
    ],
  },
  {
    source: 'Contract/Terminal hiddenRows',
    schema: switchDoc,
    initial: { on: 1, rows: [9] },
    watch: [['rows'], ['rows', 0]],
    steps: [{ set: ['on', 0] }, { push: ['rows', 4] }, { set: ['on', 1] }],
    rows: [
      [[9], 9],
      [[undefined], 'off'],
      [[undefined, 4], 'off'],
      [[9, 4], 9],
    ],
  },
  {
    source: 'Contract/Terminal terminalRows',
    schema: {
      type: 'array',
      options: { terminal: true },
      items: { type: 'string' },
    },
    ...arrayEdits,
    rows: editedRows.map((items) => [items, 'off']),
  },
  {
    source: 'Contract/Terminal prefixRows',
    schema: { type: 'array', prefixItems: [number] },
    ...arrayEdits,
    rows: editedRows.map((items, index) => [items, editedFirst[index]]),
  },
  {
    source: 'Contract/Rows report',
    schema: line,
    initial: { rows: [{ q: 1 }, { q: 3 }] },
    watch: [
      ['rows', 0, 'q'],
      ['rows', 0, 'cost'],
      ['rows', 1, 'q'],
      ['rows', 1, 'cost'],
    ],
    steps: [
      { set: [['rows', 1, 'cost'], 99] },
      { remove: ['rows', 0] },
      { insert: ['rows', 0, {}] },
      { pop: ['rows'] },
      { push: ['rows', { q: 4 }] },
      { clear: ['rows'] },
      { reset: true },
    ],
    rows: [
      [1, 10, 3, 30],
      [1, 10, 3, 99],
      [3, 99, 'off', 'off'],
      [2, 20, 3, 99],
      [2, 20, 'off', 'off'],
      [2, 20, 4, 40],
      ['off', 'off', 'off', 'off'],
      [1, 10, 3, 30],
    ],
  },
  {
    source: 'Contract/Rows replace',
    schema: line,
    initial: { rows: [{ q: 3 }] },
    watch: [['rows', 0, 'cost']],
    steps: [{ set: [['rows', 0, 'cost'], 99] }, { set: ['rows', [{ q: 3 }]] }],
    rows: [[30], [99], [30]],
  },
  {
    source: 'Contract/Calculated late',
    schema: chained,
    initial: { source: 1, rows: [7] },
    watch: [['on'], ['rows'], ['rows', 0]],
    steps: [],
    rows: [[1, [7], 'off']],
  },
  {
    source: 'Contract/Calculated coupled original',
    schema: together,
    initial: { source: 8, rows: [7] },
    watch: [['on'], ['rows']],
    steps: [{ set: ['source', 9] }],
    rows: [
      [1, [7]],
      [1, [9]],
    ],
  },
  {
    source: 'Contract/Calculated coupled vacant',
    schema: together,
    initial: { source: 8, rows: [] },
    watch: [['on'], ['rows']],
    steps: [{ set: ['source', 9] }],
    rows: [
      [1, []],
      [1, [9]],
    ],
  },
  {
    source: 'Contract/Integration slots',
    schema: { type: 'array', items: { type: 'number', default: 5 } },
    initial: [7],
    watch: [[], [0]],
    steps: [{ delete: [[0]] }, { pop: [[]] }, { push: [[]] }, { reset: true }],
    rows: [
      [[7], 7],
      [[undefined], undefined],
      [[], 'off'],
      [[5], 5],
      [[7], 7],
    ],
  },
  {
    source: 'Contract/Output trimGuard',
    schema: {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: { type: 'string' },
          options: { omitTrailingEmpty: true },
        },
        short: {
          type: 'number',
          default: 7,
          controls: { active: '../rows.length === 1' },
        },
      },
    },
    initial: { rows: ['a', ''] },
    watch: [['rows', 1], ['short']],
    steps: [{ push: ['rows', 'b'] }],
    rows: [
      ['', 7],
      ['', 'off'],
    ],
  },
  {
    source: 'Contract/Regression replacementRows',
    schema: {
      $defs: {
        row: {
          type: 'object',
          properties: {
            on: { type: 'number', controls: { active: false } },
            cost: { type: 'number', controls: whenOn },
          },
        },
      },
      type: 'array',
      items: { $ref: '#/$defs/row' },
    },
    initial: [{}],
    watch: [
      [0, 'on'],
      [0, 'cost'],
    ],
    steps: [{ set: [[], [{ on: 1 }]] }],
    rows: [
      ['off', 'off'],
      ['off', 'off'],
    ],
  },
];

describe('wave reference', () => {
  it.each(CASES)('matches the model array case $source', (entry) => {
    expect(replayModelCase(entry)).toStrictEqual(entry.rows);
  });
});
