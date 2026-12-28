import { FormErrorCode } from '@/schema-form/errors';

import { ABSENT, type BoundaryScene } from '../types';

/** Event rules: injections and conditional clears evaluated on a state the settlement does not end in. */
export const eventRuleScenes: readonly BoundaryScene[] = [
  {
    id: 'event-rules/same-value-reset-fires-once',
    origin:
      'acceptance line GAP-1: a subtree reset to the same value fires inject on a provisional value',
    schema: (log) => ({
      type: 'object',
      properties: {
        sw: { type: 'boolean' },
        other: {
          type: ['string', 'number'],
          controls: {
            inject: (value: unknown) => {
              log(value);
              return typeof value === 'string'
                ? { '../mark': 'saw-string' }
                : {};
            },
          },
        },
        osum: {
          type: ['string', 'number'],
          controls: { derived: '../other + 1' },
        },
        mark: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: "./sw === true && typeof ./other === 'string'" },
          properties: { other: { type: 'number' } },
        },
      ],
    }),
    load: { sw: true, other: '2' },
    steps: [{ reset: '/other' }],
    probes: ['thrown', 'log', 'value /mark', 'refresh /osum'],
    modes: ['sequential'],
    state: 'expected',
    expected: {
      thrown: [],
      log: [2],
      'value /mark': undefined,
      'refresh /osum': false,
    },
    // The piece narrows `other` to a number while `other` reads as text, so the load has no last wave and opens no form.
    decided: {
      sequential: {
        thrown: [`load ${FormErrorCode.BudgetExceeded}`, '0 no node at /other'],
        log: [],
        'value /mark': ABSENT,
        'refresh /osum': false,
      },
    },
  },
  {
    id: 'event-rules/reset-to-a-converted-value-fires-once',
    origin:
      'the reset of the scene above under a condition that does not read the field it narrows',
    schema: (log) => ({
      type: 'object',
      properties: {
        sw: { type: 'boolean' },
        other: {
          type: ['string', 'number'],
          controls: {
            inject: (value: unknown) => {
              log(value);
              return typeof value === 'string'
                ? { '../mark': 'saw-string' }
                : {};
            },
          },
        },
        osum: { type: 'number', controls: { derived: '../other + 1' } },
        mark: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: './sw === true' },
          properties: { other: { type: 'number' } },
        },
      ],
    }),
    load: { sw: true, other: '2' },
    steps: [{ reset: '/other' }],
    probes: ['thrown', 'log', 'value /mark', 'value /osum', 'refresh /osum'],
    modes: ['sequential'],
    state: 'expected',
    expected: {
      thrown: [],
      log: [2],
      'value /mark': undefined,
      'value /osum': 3,
      'refresh /osum': false,
    },
  },
  {
    id: 'event-rules/inject-from-a-middle-pass-node',
    origin:
      'acceptance line X3: a node present only in a middle pass fires its inject',
    schema: {
      type: 'object',
      properties: {
        a: { type: 'number' },
        d: { type: 'number', controls: { derived: '0 - ../a' } },
        x: {
          type: 'string',
          controls: {
            active: '../a > 0 && ../d > 0',
            inject: () => ({ '../log': 'x-was-here' }),
          },
        },
        log: { type: 'string' },
      },
    },
    load: { a: -1 },
    steps: [{ set: '/a', value: 1 }],
    probes: ['value /x', 'value /log'],
    modes: ['sequential', 'fresh'],
    state: 'expected',
    expected: { 'value /x': ABSENT, 'value /log': undefined },
    decided: {
      sequential: { 'value /x': ABSENT, 'value /log': 'x-was-here' },
      fresh: { 'value /x': ABSENT, 'value /log': 'x-was-here' },
    },
  },
  {
    id: 'event-rules/unset-on-stale-derived',
    origin:
      'A conditional clear reads another field after its formula is solved',
    schema: {
      type: 'object',
      properties: {
        a: { type: 'number' },
        d: { type: 'number', controls: { derived: '0 - ../a' } },
        keep: {
          type: ['string', 'null'],
          controls: { derived: '../a > 0 && ../d > 0 ? null : undefined' },
        },
      },
    },
    load: { a: -1, keep: 'saved' },
    steps: [{ set: '/a', value: 1 }],
    probes: ['value /d', 'value /keep'],
    modes: ['sequential', 'fresh'],
    state: 'expected',
    expected: { 'value /d': -1, 'value /keep': 'saved' },
    decided: {
      sequential: { 'value /d': -1, 'value /keep': null },
      fresh: { 'value /d': -1, 'value /keep': null },
    },
  },
  {
    id: 'event-rules/inject-from-a-revived-node',
    origin:
      'critique A3: a node live before the settlement leaves and returns, and fires inject as new',
    schema: (log) => ({
      type: 'object',
      properties: {
        a: { type: 'number' },
        d: { type: 'number', controls: { derived: '0 - ../a' } },
        log: { type: 'string' },
        x: {
          type: 'string',
          controls: {
            active: '../a < 0 || ../d < 0',
            inject: (value: unknown) => {
              log(value);
              return { '../log': `fired:${String(value)}` };
            },
          },
        },
      },
    }),
    load: { a: -1, x: 'v' },
    steps: [
      { set: '/log', value: '' },
      { set: '/a', value: 1 },
    ],
    probes: ['value /x', 'value /log', 'log'],
    modes: ['sequential'],
    state: 'expected',
    expected: { 'value /x': 'v', 'value /log': '', log: [] },
    decided: {
      sequential: { 'value /x': 'v', 'value /log': 'fired:v', log: ['v'] },
    },
  },
  {
    id: 'event-rules/inject-source-cleared-in-same-settlement',
    origin:
      'An injection reads a source cleared by a formula in the same operation',
    schema: {
      type: 'object',
      properties: {
        s: {
          type: ['string', 'null'],
          controls: {
            derived: '../s === "bad" || ../s === null ? null : undefined',
            inject: (value: unknown) => ({
              '../mirror': value == null ? 'none' : value,
            }),
          },
        },
        mirror: { type: 'string' },
      },
    },
    load: { s: 'ok' },
    steps: [{ set: '/s', value: 'bad' }],
    probes: ['value /s', 'value /mirror'],
    modes: ['sequential', 'fresh'],
    state: 'expected',
    expected: { 'value /s': null, 'value /mirror': 'none' },
  },
];
