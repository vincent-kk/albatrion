import { describe, expect, it } from 'vitest';

import {
  type ModelCase,
  ifOn,
  injecting,
  number,
  replayModelCase,
  whenOn,
} from './fixtures/modelCase';

const objectDefaults = {
  type: 'object',
  properties: { on: number },
  if: ifOn,
  then: {
    properties: {
      p: {
        type: 'object',
        default: { k: 1, h: 9 },
        properties: { k: { type: 'number', default: 2 }, h: number },
      },
    },
  },
};
const joint = {
  type: 'object',
  properties: { on: {}, mode: {}, p: { type: 'number', controls: whenOn } },
  allOf: [{ properties: { p: { controls: { active: '../mode === 1' } } } }],
};
const toggle = {
  initial: { on: 0, mode: 0, p: 4 },
  watch: [['p']],
  steps: [{ set: ['on', 1] }, { set: ['mode', 1] }, { set: ['on', 0] }],
  rows: [['off'], ['off'], [4], ['off']],
};
const ownedChild = (body: object) => ({
  type: 'object',
  properties: { on: number, p: body },
});
const directBody = ownedChild({
  type: 'object',
  controls: whenOn,
  properties: { x: { type: 'number', default: 3 } },
});
const linkedBody = {
  $defs: {
    body: {
      type: 'object',
      properties: { x: { type: 'number', default: 3 } },
    },
  },
  ...ownedChild({ $ref: '#/$defs/body', controls: whenOn }),
};
const cold = {
  initial: { on: 0, p: { x: 8 } },
  watch: [['on'], ['p', 'x']],
  steps: [{ set: ['on', 1] }],
  rows: [
    [0, 'off'],
    [1, 8],
  ],
};
const frozen = (bonus: object) => ({
  type: 'object',
  properties: {
    zip: injecting((value) => {
      if (value === 2) return { '../bonus': 8, '': 3 };
      if (value === 3) return { '../on': 1 };
      return value === 4 ? { '../bonus': undefined } : undefined;
    }),
    on: number,
    bonus: { controls: whenOn, ...bonus },
  },
});
const overlap = (inject?: (value: any) => unknown) => ({
  type: 'object',
  properties: {
    source: { type: 'number', ...(inject && { controls: { inject } }) },
    twice: { type: 'number', controls: { derived: '../source * 2' } },
  },
});
const competing = {
  initial: { source: 2, twice: 9 },
  watch: [['source'], ['twice']],
  steps: [{ set: ['source', 3] }, { delete: ['source'] }],
};

const CASES: readonly ModelCase[] = [
  { source: 'Contract/Activation joint', schema: joint, ...toggle },
  {
    source: 'Contract/Activation conditional',
    schema: {
      type: 'object',
      properties: { on: {}, mode: {}, p: number },
      allOf: [
        {
          controls: { active: './mode === 1' },
          properties: { p: { controls: whenOn } },
        },
      ],
    },
    initial: { on: 0, mode: 0, p: 4 },
    watch: [['p']],
    steps: [{ set: ['mode', 1] }, { set: ['on', 1] }],
    rows: [[4], ['off'], [4]],
  },
  {
    source: 'Contract/Activation grouped',
    schema: {
      type: 'object',
      properties: { on: {}, mode: {}, p: number },
      controls: {
        fields: [
          { targets: ['p'], controls: { active: './on === 1' } },
          { targets: ['p'], controls: { active: './mode === 1' } },
        ],
      },
    },
    ...toggle,
  },
  {
    source: 'Contract/Agreement dormant direct cold',
    schema: directBody,
    ...cold,
  },
  {
    source: 'Contract/Agreement dormant linked cold',
    schema: linkedBody,
    ...cold,
  },
  {
    source: 'Contract/Agreement dormant linked warm',
    schema: linkedBody,
    ...cold,
    initial: { on: 1, p: { x: 8 } },
    steps: [{ set: ['on', 0] }, { set: ['on', 1] }],
    rows: [
      [1, 8],
      [0, 'off'],
      [1, 8],
    ],
  },
  {
    source: 'Contract/Agreement objectGate together',
    schema: ownedChild({
      type: 'object',
      properties: {
        k: { type: 'number', default: 5, controls: { active: '/on === 1' } },
      },
    }),
    initial: { on: 0, p: {} },
    watch: [['on'], ['p', 'k']],
    steps: [{ merge: { on: 1, p: { k: 9 } } }],
    rows: [
      [0, 'off'],
      [1, 9],
    ],
  },
  {
    source: 'Contract/Agreement first again',
    schema: {
      type: 'object',
      properties: {
        on: injecting((_, { rootValue }) => ({ '../saved': rootValue.x ?? 0 })),
        x: { type: 'number', default: 5, controls: whenOn },
        saved: number,
      },
    },
    initial: { on: '1' },
    watch: [['on'], ['x'], ['saved']],
    steps: [{ set: ['on', 0] }, { reset: true }],
    rows: [
      [1, 5, 5],
      [0, 'off', 0],
      [1, 5, 5],
    ],
  },
  {
    source: 'Contract/Agreement restored',
    schema: {
      type: 'object',
      properties: {
        on: number,
        x: { type: 'number', default: 5, controls: whenOn },
      },
    },
    initial: { on: 0, x: 7 },
    watch: [['on'], ['x']],
    steps: [{ merge: { on: 1 } }, { reset: true }, { overwrite: { on: 1 } }],
    rows: [
      [0, 'off'],
      [1, 7],
      [0, 'off'],
      [1, 5],
    ],
  },
  {
    source: 'Contract/Agreement priority host',
    schema: overlap(),
    ...competing,
    rows: [
      [2, 9],
      [3, 6],
      [undefined, 6],
    ],
  },
  {
    source: 'Contract/Agreement priority plusOne',
    schema: overlap((value) =>
      value === undefined ? undefined : { '../twice': value + 1 },
    ),
    ...competing,
    rows: [
      [2, 9],
      [3, 4],
      [undefined, 4],
    ],
  },
  {
    source: 'Contract/Frozen erase',
    schema: frozen({ type: 'number', default: 5 }),
    initial: { on: 1, bonus: 7 },
    watch: [['on'], ['zip'], ['bonus']],
    steps: [{ merge: { on: 0, zip: 4 } }, { set: ['on', 1] }],
    rows: [
      [1, undefined, 7],
      [0, 4, 'off'],
      [1, 4, 7],
    ],
  },
  {
    source: 'Contract/Frozen terminal',
    schema: frozen({ type: 'object', options: { terminal: true } }),
    initial: { on: 1, bonus: { k: 7 } },
    watch: [['bonus']],
    steps: [{ merge: { on: 0, zip: 4 } }, { set: ['on', 1] }],
    rows: [[{ k: 7 }], ['off'], [{ k: 7 }]],
  },
  {
    source: 'Contract/Integration chainRows',
    schema: {
      type: 'object',
      properties: {
        source: number,
        twice: { type: 'number', controls: { derived: '../source * 2' } },
        total: { type: 'number', controls: { derived: '../twice + 1' } },
      },
    },
    initial: { source: 2 },
    watch: [['source'], ['twice'], ['total']],
    steps: [{ set: ['source', 3] }, { delete: ['source'] }, { reset: true }],
    rows: [
      [2, 4, 5],
      [3, 6, 7],
      [undefined, 6, 7],
      [2, 4, 5],
    ],
  },
  {
    source: 'Contract/Integration activeRows',
    schema: {
      type: 'object',
      properties: {
        on: number,
        mode: { type: 'number', controls: whenOn },
        price: { type: 'number', controls: { active: '../mode === 1' } },
        copy: { type: 'number', controls: { derived: '../price' } },
      },
    },
    initial: { on: 1, mode: 1, price: 7 },
    watch: [['mode'], ['price'], ['copy']],
    steps: [{ set: ['on', 0] }, { set: ['on', 1] }],
    rows: [
      [1, 7, 7],
      ['off', 'off', 7],
      [1, 7, 7],
    ],
  },
  {
    source: 'Contract/Conditions enabledRows',
    schema: {
      $defs: {
        charge: {
          properties: {
            cost: { type: 'number', controls: { derived: '../q * 10' } },
          },
        },
        rule: {
          if: ifOn,
          then: { $ref: '#/$defs/charge' },
          else: { properties: { fee: { type: 'number', default: 5 } } },
        },
      },
      type: 'object',
      properties: { on: number },
      allOf: [{ properties: { q: number } }, { $ref: '#/$defs/rule' }],
    },
    initial: { on: 0, q: 2 },
    watch: [['cost'], ['fee']],
    steps: [{ merge: { on: 1 } }, { merge: { q: 3 } }, { merge: { on: 0 } }],
    rows: [
      ['off', 5],
      [20, 'off'],
      [30, 'off'],
      ['off', 5],
    ],
  },
  {
    source: 'Contract/References nestedRows',
    schema: {
      $defs: {
        record: {
          type: 'object',
          properties: { on: number },
          if: ifOn,
          then: { properties: { k: { type: 'number', default: 5 } } },
        },
      },
      ...ownedChild({
        type: 'object',
        controls: whenOn,
        properties: { q: { $ref: '#/$defs/record' } },
      }),
    },
    initial: { on: 0, p: { q: { on: 0, k: 8 } } },
    watch: [['on'], ['p', 'q', 'on'], ['p', 'q', 'k']],
    steps: [{ set: ['on', 1] }, { set: [['p', 'q', 'on'], 1] }],
    rows: [
      [0, 'off', 'off'],
      [1, 0, 'off'],
      [1, 1, 5],
    ],
  },
  {
    source: 'Scenes/Integrated/ObjectDefaults assembled 1',
    schema: objectDefaults,
    initial: { on: 0 },
    watch: [['on'], ['p', 'k'], ['p', 'h']],
    steps: [{ merge: { on: 1 } }],
    rows: [
      [0, 'off', 'off'],
      [1, 2, 9],
    ],
  },
  {
    source: 'Scenes/Integrated/ObjectDefaults assembled 2',
    schema: objectDefaults,
    initial: { on: 0 },
    watch: [['on'], ['p', 'k'], ['p', 'h']],
    steps: [{ merge: { on: 1, p: { k: 8 } } }],
    rows: [
      [0, 'off', 'off'],
      [1, 8, 9],
    ],
  },
];

describe('wave reference', () => {
  it.each(CASES)('matches the model field case $source', (entry) => {
    expect(replayModelCase(entry)).toStrictEqual(entry.rows);
  });
});
