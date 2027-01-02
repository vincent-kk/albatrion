import { FormErrorCode } from '@/schema-form/errors';

import type { BoundaryScene } from '../types';

/** The channels a budget error reaches when the load cannot settle. */
const LOAD_BUDGET_ERROR = {
  thrown: [`load ${FormErrorCode.BudgetExceeded}`],
  reports: [`error ${FormErrorCode.BudgetExceeded} load`],
  status: 'degraded',
};

/** A field active only while it is absent, with a default that makes it present. */
const selfPresenceFlip = {
  type: 'object',
  properties: {
    x: {
      type: 'string',
      default: 'D',
      controls: { active: '../x === undefined' },
    },
    y: { type: 'string' },
  },
} as const;

/**
 * Support limits for settlement and for binding an embedded resource in a different dialect family.
 */
export const supportLimitScenes: readonly BoundaryScene[] = [
  {
    id: 'support-limits/embedded-draft-changes-identifier-key',
    origin:
      'The form binds the object the validators apply inside an embedded resource.',
    schema: {
      $schema: 'http://json-schema.org/draft-07/schema#',
      $id: 'https://mixed-dialect.invalid/root.json',
      type: 'object',
      properties: { value: { $ref: '#/definitions/legacy/allOf/0' } },
      definitions: {
        T: { type: 'string', pattern: '^root$' },
        legacy: {
          $schema: 'http://json-schema.org/draft-04/schema#',
          id: 'inner.json',
          definitions: { T: { type: 'string', pattern: '^inner$' } },
          allOf: [{ $ref: '#/definitions/T' }],
        },
      },
    },
    load: { value: 'root' },
    steps: [],
    probes: ['schema.pattern /value'],
    modes: ['sequential'],
    state: 'expected',
    expected: { 'schema.pattern /value': '^root$' },
  },
  {
    id: 'support-limits/field-flips-its-own-presence',
    origin:
      'settlement evaluation E7b (26C-11 is the if/then form): a field active only while it is absent',
    schema: selfPresenceFlip,
    load: {},
    steps: [],
    probes: [
      'thrown',
      'reports',
      'status',
      'budget',
      'source /x',
      'names /x',
      'names /y',
    ],
    modes: ['sequential'],
    state: 'expected',
    expected: {
      ...LOAD_BUDGET_ERROR,
      budget: 'solve',
      'source /x': undefined,
      'names /x': true,
      'names /y': false,
    },
    decided: {
      sequential: {
        ...LOAD_BUDGET_ERROR,
        budget: 'wave',
        'source /x': '(absent)',
        'names /x': true,
        'names /y': false,
      },
    },
  },
  {
    id: 'support-limits/error-names-the-loop-participants',
    origin:
      'acceptance line "error of a loop without an answer" and design N13, on the E7b loop',
    schema: selfPresenceFlip,
    load: {},
    steps: [],
    probes: ['names /x', 'names /y'],
    modes: ['sequential'],
    state: 'expected',
    expected: { 'names /x': true, 'names /y': false },
  },
  {
    id: 'support-limits/self-reader-through-a-derived-copy',
    origin:
      'settlement evaluation P1 and acceptance line "self-reading": a gate reads a derived copy of the union it types',
    schema: {
      type: 'object',
      properties: {
        u: { type: ['string', 'number'] },
        d: { type: ['string', 'number'], controls: { derived: '../u' } },
        z: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: "typeof ./d === 'string'" },
          properties: { u: { type: 'number' } },
        },
      ],
    },
    load: { u: '2' },
    steps: [],
    probes: [
      'thrown',
      'reports',
      'status',
      'budget',
      'source /u',
      'names /u',
      'names /d',
      'names /z',
    ],
    modes: ['sequential'],
    state: 'expected',
    expected: {
      ...LOAD_BUDGET_ERROR,
      budget: 'solve',
      'source /u': '2',
      'names /u': false,
      'names /d': true,
      'names /z': false,
    },
    decided: {
      sequential: {
        ...LOAD_BUDGET_ERROR,
        budget: 'wave',
        'source /u': '(absent)',
        'names /u': false,
        'names /d': true,
        'names /z': false,
      },
    },
  },
  {
    id: 'support-limits/conditions-that-negate-each-other',
    origin:
      'settlement evaluation P5: unit shown for a numeric amount, amount typed number while unit is absent',
    schema: {
      type: 'object',
      properties: {
        amount: { type: ['string', 'number'] },
        unit: {
          type: 'string',
          default: 'kg',
          controls: { active: "typeof ../amount === 'number'" },
        },
        z: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: './unit === undefined' },
          properties: { amount: { type: 'number' } },
        },
      ],
    },
    load: { amount: '5' },
    steps: [],
    probes: [
      'thrown',
      'reports',
      'status',
      'budget',
      'source /amount',
      'names /amount',
      'names /unit',
      'names /z',
    ],
    modes: ['sequential'],
    state: 'expected',
    expected: {
      ...LOAD_BUDGET_ERROR,
      budget: 'solve',
      'source /amount': '5',
      'names /amount': false,
      'names /unit': true,
      'names /z': false,
    },
    decided: {
      sequential: {
        ...LOAD_BUDGET_ERROR,
        budget: 'wave',
        'source /amount': '(absent)',
        'names /amount': false,
        'names /unit': true,
        'names /z': false,
      },
    },
  },
  {
    id: 'support-limits/even-ring-of-typing-gates',
    origin:
      'settlement evaluation P3 (unreachable fixed point; seeds 12, 75, 230, 1552 share the class)',
    schema: {
      type: 'object',
      properties: {
        u0: { type: ['string', 'number'] },
        u1: { type: ['string', 'number'] },
        u2: { type: ['string', 'number'] },
        u3: { type: ['string', 'number'] },
        z: { type: 'string' },
      },
      allOf: [0, 1, 2, 3].map((index) => ({
        controls: { active: `typeof ./u${(index + 1) % 4} === 'string'` },
        properties: { [`u${index}`]: { type: 'number' } },
      })),
    },
    load: { u0: '0', u1: '0', u2: '0', u3: '0' },
    steps: [],
    probes: [
      'thrown',
      'reports',
      'status',
      'budget',
      'source /u0',
      'names /u0',
      'names /u1',
      'names /u2',
      'names /u3',
      'names /z',
    ],
    modes: ['sequential'],
    state: 'expected',
    expected: {
      ...LOAD_BUDGET_ERROR,
      budget: 'solve',
      'source /u0': '0',
      'names /u0': false,
      'names /u1': false,
      'names /u2': false,
      'names /u3': false,
      'names /z': false,
    },
    decided: {
      sequential: {
        ...LOAD_BUDGET_ERROR,
        budget: 'wave',
        'source /u0': '(absent)',
        'names /u0': false,
        'names /u1': false,
        'names /u2': false,
        'names /u3': false,
        'names /z': false,
      },
    },
  },
];
