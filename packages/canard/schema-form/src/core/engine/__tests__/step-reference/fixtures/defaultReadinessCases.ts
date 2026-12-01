import type { Schema, Write } from '../types';

/** A complete history with literal published observations in authored order. */
interface ReadinessCase {
  /** Behavior tested at the next default choice. */
  title: string;
  /** Authored form. */
  schema: Schema;
  /** Initial data. */
  load?: Record<string, unknown>;
  /** Caller write that starts a non-load appearance. */
  write?: Write;
  /** Published result after the history. */
  output: Record<string, unknown>;
}

const stopper = { type: 'boolean', default: true };
const contender = {
  type: 'number',
  default: 5,
  controls: { active: '../stopper !== true' },
};
const receipt = { type: 'number', controls: { derived: '../contender' } };
const p = { type: ['string', 'number'], default: 42 };
const t = { type: 'boolean', default: true };
const narrowing = {
  controls: { active: './t !== true' },
  properties: { p: { type: 'number' } },
};
const visibility = {
  controls: { active: './a === 1' },
  properties: { b: { controls: { visible: false } } },
};
const a = { type: 'number', default: 1, controls: { active: '../b !== 2' } };
const b = { type: 'number', default: 2 };
const mid = {
  type: 'number',
  default: 5,
  controls: { active: '../flag !== true' },
};
const flag = { type: 'boolean', controls: { derived: '../stopper' } };
const cache = { type: 'number', controls: { derived: '../mid' } };
const target = { type: 'string', default: 'fb' };
const cacheSelection = {
  controls: { active: './cache === 5' },
  properties: { target: { default: 'hit' } },
};
const open = { type: 'boolean' };
const calculated = {
  type: 'number',
  default: 5,
  controls: {
    active: '../open === true',
    derived: '../x === 10 ? 20 : undefined',
  },
};
const opening = {
  type: 'number',
  default: 10,
  controls: { active: '../open === true' },
};
const leak = {
  type: 'string',
  controls: { derived: '../p === 5 ? "leaked" : undefined' },
};
const orderWrite = { path: '/open', value: true };
const mutualB = { ...b, controls: { active: '../a !== 1' } };
const x = { type: 'number', default: 1 };
const y = { type: 'number', default: 2 };
const observer = {
  type: 'number',
  controls: { derived: '../x === 1 && ../y !== 2 ? 9 : undefined' },
};
const other = { type: 'number', default: 99 };
const cyclicTarget = {
  type: 'number',
  default: 1,
  controls: { active: '../other !== 99' },
};
const cyclicSelection = {
  controls: { active: './target === 1' },
  properties: { other: { default: 10 } },
};
const cyclicT = { ...t, controls: { active: '../p !== 42' } };
const cyclicReceipt = { type: 'boolean', controls: { derived: '../t' } };
const cyclicType = {
  controls: { active: './t === true' },
  properties: { p: { type: 'number' } },
};

/** Default readiness histories, grouped by the source of a wait or order effect. */
export const defaultReadinessCases: readonly (readonly ReadinessCase[])[] = [
  [
    {
      title: 'waits for a liveness input',
      schema: { type: 'object', properties: { contender, stopper, receipt } },
      output: { stopper: true },
    },
    {
      title: 'waits for a liveness input declared first',
      schema: { type: 'object', properties: { stopper, contender, receipt } },
      output: { stopper: true },
    },
  ],
  [
    {
      title:
        'waits on a later tuple position before a formula can see a transient default',
      schema: {
        type: 'object',
        properties: {
          arr: {
            type: 'array',
            prefixItems: [
              {
                type: 'number',
                default: 5,
                controls: { active: '../1 !== true' },
              },
              { type: 'boolean', default: true },
            ],
          },
          r: {
            type: 'number',
            controls: { derived: '../arr/0 === 5 ? 5 : undefined' },
          },
        },
      },
      output: { arr: [null, true] },
    },
  ],
  [
    {
      title: 'waits for the selected kinds before replacing a rejected source',
      schema: { type: 'object', properties: { p, t }, allOf: [narrowing] },
      load: { p: 'hello' },
      output: { p: 'hello', t: true },
    },
    {
      title:
        'keeps the supplied source when the type selector input is declared first',
      schema: { type: 'object', properties: { t, p }, allOf: [narrowing] },
      load: { p: 'hello' },
      output: { p: 'hello', t: true },
    },
  ],
  [
    {
      title: 'does not add a return edge for visibility',
      schema: {
        type: 'object',
        properties: {
          a,
          b,
          r: { type: 'number', controls: { derived: '../a' } },
        },
        allOf: [visibility],
      },
      output: { b: 2 },
    },
    {
      title: 'ignores visibility with its target declared first',
      schema: {
        type: 'object',
        properties: {
          b,
          a,
          r: { type: 'number', controls: { derived: '../a' } },
        },
        allOf: [visibility],
      },
      output: { b: 2 },
    },
    {
      title:
        'ignores a visibility target when its gate also selects an unrelated default',
      schema: {
        type: 'object',
        properties: {
          a,
          b,
          q: { type: 'number', controls: { derived: '../b' } },
          c: { type: 'number' },
          r: { type: 'number', controls: { derived: '../a' } },
        },
        allOf: [
          {
            ...visibility,
            properties: { ...visibility.properties, c: { default: 4 } },
          },
          {
            controls: { active: './q === 3' },
            properties: { b: { default: 8 } },
          },
        ],
      },
      output: { b: 2, q: 2 },
    },
  ],
  [
    {
      title: 'keeps the base default through a selector chained to liveness',
      schema: {
        type: 'object',
        properties: { contender, x, stopper },
        allOf: [
          {
            controls: { active: './contender === 5' },
            properties: { x: { default: 2 } },
          },
        ],
      },
      output: { x: 1, stopper: true },
    },
  ],
  [
    {
      title:
        'stops following formula inputs while its load default controls the reading',
      schema: {
        type: 'object',
        properties: {
          a,
          b: { ...b, default: 3 },
          f: { type: 'number', default: 8, controls: { derived: '../a' } },
          r: { type: 'number', controls: { derived: '../a' } },
        },
        allOf: [
          {
            controls: { active: './f === 8' },
            properties: { b: { default: 2 } },
          },
        ],
      },
      output: { f: 8, b: 2 },
    },
    {
      title: 'waits for its own formula outside a load',
      schema: {
        type: 'object',
        properties: { open, p: calculated, x: opening, r: leak },
      },
      load: { open: false },
      write: orderWrite,
      output: { open: true, p: 20, x: 10 },
    },
    {
      title: 'waits for its own formula input declared first',
      schema: {
        type: 'object',
        properties: { open, x: opening, p: calculated, r: leak },
      },
      load: { open: false },
      write: orderWrite,
      output: { open: true, p: 20, x: 10 },
    },
  ],
  [
    {
      title: 'follows a selector through a formula and formula-fed liveness',
      schema: {
        type: 'object',
        properties: { mid, stopper, flag, cache, target },
        allOf: [cacheSelection],
      },
      output: { stopper: true, flag: true, target: 'fb' },
    },
    {
      title: 'follows the same selector when the stopper is declared first',
      schema: {
        type: 'object',
        properties: { stopper, mid, flag, cache, target },
        allOf: [cacheSelection],
      },
      output: { stopper: true, flag: true, target: 'fb' },
    },
  ],
  [
    {
      title: 'uses declaration order inside mutual liveness waits with a first',
      schema: { type: 'object', properties: { a, b: mutualB } },
      output: { a: 1 },
    },
    {
      title: 'uses declaration order inside mutual liveness waits with b first',
      schema: { type: 'object', properties: { b: mutualB, a } },
      output: { b: 2 },
    },
  ],
  [
    {
      title: 'holds a formula reading the intermediate solution with x first',
      schema: { type: 'object', properties: { x, y, r: observer } },
      output: { x: 1, y: 2, r: 9 },
    },
    {
      title: 'holds absence with y first in incomparable defaults',
      schema: { type: 'object', properties: { y, x, r: observer } },
      output: { x: 1, y: 2 },
    },
  ],
  [
    {
      title:
        'settles a cycle of liveness and default selection with other first',
      schema: {
        type: 'object',
        properties: { other, target: cyclicTarget },
        allOf: [cyclicSelection],
      },
      output: { other: 99 },
    },
    {
      title:
        'settles a cycle of liveness and default selection with target first',
      schema: {
        type: 'object',
        properties: { target: cyclicTarget, other },
        allOf: [cyclicSelection],
      },
      output: { other: 10, target: 1 },
    },
  ],
  [
    {
      title: 'settles a cycle of type selection and liveness with t first',
      schema: {
        type: 'object',
        properties: { t: cyclicT, p, r: cyclicReceipt },
        allOf: [cyclicType],
      },
      output: { p: 42, r: true },
    },
    {
      title: 'settles a cycle of type selection and liveness with p first',
      schema: {
        type: 'object',
        properties: { p, t: cyclicT, r: cyclicReceipt },
        allOf: [cyclicType],
      },
      output: { p: 42 },
    },
  ],
];
