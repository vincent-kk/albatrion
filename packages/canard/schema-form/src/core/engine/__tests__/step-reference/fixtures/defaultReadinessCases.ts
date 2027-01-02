import type { Schema, Settlement, Write } from '../types';

/** A complete history with literal published observations in authored order. */
interface ReadinessCase {
  /** Behavior tested at the next default choice. */
  title: string;
  /** Authored form. */
  schema: Schema;
  /** Initial data. */
  load?: Record<string, unknown>;
  /** Operation after load when the witness needs a fresh entry or reset scope. */
  write?: Write | Extract<Settlement, { kind: 'reset' }>;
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

/**
 * Run a readiness witness with both authored property orders.
 * @param title - Dependency whose ready default must win
 * @param schema - Object form with ordered declarations to permute
 * @param output - Result required under both orders
 * @param load - Original data shared by the two replays
 * @param write - Optional operation following initialization
 * @returns One case per authored order
 */
function inEitherOrder(
  title: string,
  schema: Schema & { properties: NonNullable<Schema['properties']> },
  output: ReadinessCase['output'],
  load?: ReadinessCase['load'],
  write?: ReadinessCase['write'],
): readonly ReadinessCase[] {
  return [
    { title, schema, output, load, write },
    {
      title: title + ' in reverse property order',
      schema: {
        ...schema,
        properties: Object.fromEntries(
          Object.entries(schema.properties).reverse(),
        ),
      },
      output,
      load,
      write,
    },
  ];
}

/** Container shape narrowed while its child remains eligible to fill. */
const boxWithUnion = {
  type: ['object', 'string'],
  properties: { p },
};
/** The virtual tuple supplies the same member whose own default is selected. */
const pair = { fields: ['a', 'b'], controls: { default: [7, 8] } };
/** Controls that can change the proposal's read without attaching a new formula. */
const flagDefault = { type: 'boolean', default: true };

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
  inEitherOrder(
    'waits for the kinds selected at a child of a loaded object',
    {
      type: 'object',
      properties: { box: boxWithUnion, t },
      allOf: [
        {
          controls: { active: './t !== true' },
          properties: {
            box: { type: 'object', properties: { p: { type: 'number' } } },
          },
        },
      ],
    },
    { box: { p: 'hello' }, t: true },
    { box: { p: 'hello' } },
  ),
  inEitherOrder(
    'retains a loaded child when its ancestor kind admits it again',
    {
      type: 'object',
      properties: { box: boxWithUnion, t },
      allOf: [
        {
          controls: { active: './t !== true' },
          properties: { box: { type: 'string' } },
        },
      ],
    },
    { box: { p: 'hello' }, t: true },
    { box: { p: 'hello' } },
  ),
  inEitherOrder(
    'resolves ancestor liveness before filling its child',
    {
      type: 'object',
      properties: {
        box: {
          type: 'object',
          controls: { active: '../t !== true' },
          properties: { p: { type: 'number', default: 7 } },
        },
        t,
      },
    },
    { t: true },
  ),
  inEitherOrder(
    'uses the selected virtual contribution against the member default',
    {
      type: 'object',
      properties: { a: { type: 'number', default: 1 }, b: { type: 'number' } },
      options: { virtual: { pair } },
    },
    { a: 7, b: 8 },
  ),
  inEitherOrder(
    'waits for a virtual member to be hidden by another default',
    {
      type: 'object',
      properties: {
        a: { type: 'number', controls: { active: '../t !== true' } },
        b: { type: 'number' },
        t,
      },
      options: { virtual: { pair } },
    },
    { b: 8, t: true },
  ),
  inEitherOrder(
    'takes a container default before its array item default',
    {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          default: [7],
          prefixItems: [{ type: 'number', default: 3 }],
        },
        t,
      },
    },
    { rows: [7], t: true },
  ),
  inEitherOrder(
    'settles item liveness from a default outside the array',
    {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          prefixItems: [
            {
              type: 'number',
              default: 3,
              controls: { active: '../../t !== true' },
            },
          ],
        },
        t,
      },
    },
    { t: true },
    { rows: [] },
  ),
  inEitherOrder(
    'follows the formula supplying a loaded union type selector',
    {
      type: 'object',
      properties: {
        p,
        t,
        flag: { type: 'boolean', controls: { derived: '../t' } },
      },
      allOf: [{ ...narrowing, controls: { active: './flag !== true' } }],
    },
    { p: 'hello', t: true, flag: true },
    { p: 'hello' },
  ),
  inEitherOrder(
    'judges appearance against the empty subtree reset scope',
    {
      type: 'object',
      properties: {
        box: { type: 'object', properties: { p, t }, allOf: [narrowing] },
        outside: { type: 'number', default: 5 },
      },
    },
    { box: { p: 'hello', t: true }, outside: 5 },
    { box: { p: 'hello' } },
    { kind: 'reset', path: '/box' },
  ),
  inEitherOrder(
    'uses a protected formula value while selecting another default',
    {
      type: 'object',
      properties: {
        seed: flagDefault,
        n: {
          type: 'number',
          default: 8,
          controls: { derived: '../seed ? 9 : 0' },
        },
        other: { type: 'number', default: 1 },
      },
      allOf: [
        {
          controls: { active: './n === 3' },
          properties: { other: { default: 7 } },
        },
      ],
    },
    { seed: true, n: 3, other: 7 },
    { n: 3 },
  ),
  inEitherOrder(
    'retains a loaded number when another default selects the union kinds',
    {
      type: 'object',
      properties: { n: { type: ['number', 'boolean'], default: true }, t },
      allOf: [
        {
          controls: { active: './t !== true' },
          properties: { n: { type: 'boolean' } },
        },
      ],
    },
    { n: 7, t: true },
    { n: 7 },
  ),
  inEitherOrder(
    'selects omitEmpty while preserving the accepted empty source',
    {
      type: 'object',
      properties: { text: { type: 'string', default: 'fill' }, t },
      allOf: [
        {
          controls: { active: './t === true' },
          properties: { text: { options: { omitEmpty: false } } },
        },
      ],
    },
    { text: '', t: true },
    { text: '' },
  ),
  inEitherOrder(
    'waits for the nullable kinds that keep a loaded null',
    {
      type: 'object',
      properties: { n: { type: ['number', 'null'], default: 7 }, t },
      allOf: [
        {
          controls: { active: './t !== true' },
          properties: { n: { type: 'number' } },
        },
      ],
    },
    { n: null, t: true },
    { n: null },
  ),
  inEitherOrder(
    'selects trailing omission from another default',
    {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          prefixItems: [{ type: 'number', default: 3 }, { type: 'number' }],
        },
        t,
      },
      allOf: [
        {
          controls: { active: './t === true' },
          properties: { rows: { options: { omitTrailingEmpty: true } } },
        },
      ],
    },
    { rows: [3], t: true },
    { rows: [undefined, undefined] },
  ),
  inEitherOrder(
    'selects readOnly without imposing a value dependency',
    {
      type: 'object',
      properties: { a: { type: 'number', default: 1 }, t },
      allOf: [
        {
          controls: { active: './t === true' },
          properties: { a: { controls: { readOnly: true } } },
        },
      ],
    },
    { a: 1, t: true },
  ),
];
