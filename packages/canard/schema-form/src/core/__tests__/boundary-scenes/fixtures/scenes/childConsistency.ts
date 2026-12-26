import type { BoundaryScene } from '../types';

/** While `o` has an output, `p` keeps its empty value in it. */
const omitEmptyBelowGate = {
  type: 'object',
  properties: {
    o: {
      type: 'object',
      properties: {
        p: { type: 'object', properties: { x: { type: 'string' } } },
      },
    },
  },
  if: { required: ['o'] },
  then: {
    properties: {
      o: { properties: { p: { options: { omitEmpty: false } } } },
    },
  },
} as const;

/** Child consistency when a gate changes selected schema metadata below it. */
export const childConsistencyScenes: readonly BoundaryScene[] = [
  {
    id: 'child-consistency/if-turned-off-two-levels-up',
    origin:
      'acceptance line C: an if without else turns off and its constraint two levels down disappears',
    schema: {
      type: 'object',
      properties: {
        k: { type: 'string' },
        list: {
          type: 'array',
          items: { type: 'object', properties: { v: { type: 'string' } } },
        },
      },
      allOf: [
        {
          if: { properties: { k: { const: '1' } }, required: ['k'] },
          then: {
            properties: {
              list: { items: { properties: { v: { maxLength: 5 } } } },
            },
          },
        },
      ],
    },
    load: { k: '1', list: [{ v: 'a' }] },
    steps: [{ note: 'load' }, { set: '/k', value: '0' }],
    probes: ['schema.maxLength /list/0/v'],
    modes: ['sequential', 'fresh'],
    state: 'expected',
    expected: {
      'load: schema.maxLength /list/0/v': 5,
      'schema.maxLength /list/0/v': undefined,
    },
  },
  {
    id: 'child-consistency/omit-empty-two-levels-below-gate',
    origin:
      'a gate reading its own output keeps a nested omitEmpty option when the last value is cleared, because the option keeps the output',
    schema: omitEmptyBelowGate,
    load: { o: { p: { x: 'a' } } },
    steps: [{ note: 'load' }, { set: '/o/p/x', value: undefined }],
    probes: ['schema.options /o/p', 'value /o'],
    modes: ['sequential'],
    state: 'expected',
    expected: {
      'load: schema.options /o/p': { omitEmpty: false },
      'load: value /o': { p: { x: 'a' } },
      'schema.options /o/p': { omitEmpty: false },
      'value /o': { p: {} },
    },
  },
  {
    id: 'child-consistency/omit-empty-two-levels-loaded-empty',
    origin:
      'a form that opens with the cleared value has no output for the gate to read, so the option does not apply',
    schema: omitEmptyBelowGate,
    load: { o: { p: {} } },
    steps: [],
    probes: ['schema.options /o/p', 'value /o'],
    modes: ['sequential'],
    state: 'expected',
    expected: { 'schema.options /o/p': undefined, 'value /o': {} },
  },
];
