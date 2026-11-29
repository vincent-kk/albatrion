import type { AuthoredSchema } from '../../../../types/jsonSchema';
import type { RequirementEntry } from './types';

/** Object default read by a derived child through its sibling. */
const objectWithDerivedChild = {
  type: 'object',
  default: { x: 'X1' },
  properties: {
    x: { type: 'string' },
    z: { type: 'string', controls: { derived: "../x === 'X1' ? 'Z1' : 'Z0'" } },
  },
} satisfies AuthoredSchema;

/**
 * Family 9 of the settlement requirement sheet: defaults of an object and of its children, where the ancestor's
 * default is selected by a gate that reads a fill or a value of the same settlement, and a position that a rule's
 * write creates. The ancestor's default comes first and the children's defaults fill only the keys it leaves absent
 * (frame invariant S1). The default choices family covers an ancestor default `{a:'P', b:'Q'}` over a child default.
 */
export const parentChildDefaultEntries: readonly RequirementEntry[] = [
  {
    line: 'model attack C11-A',
    scene: {
      id: 'requirements/partial-ancestor-default-over-child-defaults',
      origin:
        'attack on the proposal model C11-A: an ancestor default that names one key, selected by a filled gate, over defaults of both children',
      schema: {
        type: 'object',
        properties: {
          g: { type: 'string', default: 'on' },
          o: {
            type: 'object',
            properties: {
              a: { type: 'string', default: 'C' },
              b: { type: 'string', default: 'Q' },
            },
          },
        },
        allOf: [
          {
            controls: { active: "./g === 'on'" },
            properties: { o: { default: { a: 'P' } } },
          },
        ],
      },
      load: {},
      steps: [],
      probes: ['value /o'],
      modes: ['sequential'],
      state: 'expected',
      expected: { 'value /o': { a: 'P', b: 'Q' } },
    },
  },
  {
    line: 'order attack N1',
    scene: {
      id: 'requirements/ancestor-default-gated-on-its-own-absence',
      origin:
        'attack on the dependency-order model N1: an ancestor default selected while the object is absent and a filled sibling is on, over a child default',
      schema: {
        type: 'object',
        properties: {
          g: { type: 'string', default: 'on' },
          o: {
            type: 'object',
            properties: {
              a: { type: 'string', default: 'C' },
              b: { type: 'string' },
            },
          },
        },
        allOf: [
          {
            controls: { active: "./g === 'on' && ./o === undefined" },
            properties: { o: { default: { b: 'Q' } } },
          },
        ],
      },
      load: {},
      steps: [],
      probes: ['value /o'],
      modes: ['sequential'],
      state: 'expected',
      expected: { 'value /o': { a: 'C', b: 'Q' } },
    },
  },
  {
    line: 'order attack N6',
    scene: {
      id: 'requirements/default-of-a-position-a-derived-write-creates',
      origin:
        'attack on the dependency-order model N6: an item position that a derived array write creates takes its default',
      schema: {
        type: 'object',
        properties: {
          s: { type: 'number' },
          src: {
            type: 'array',
            items: { type: 'object', properties: { a: { type: 'string' } } },
          },
          none: {
            type: 'array',
            items: { type: 'object', properties: { a: { type: 'string' } } },
          },
          items: {
            type: 'array',
            controls: { derived: '../s === 1 ? ../src : ../none' },
            items: {
              type: 'object',
              properties: {
                a: { type: 'string' },
                b: { type: 'string', default: 'DEF' },
              },
            },
          },
        },
      },
      load: { s: 0, src: [{ a: 'X' }], none: [] },
      steps: [{ set: '/s', value: 1 }],
      probes: ['value /items'],
      modes: ['sequential'],
      state: 'expected',
      expected: { 'value /items': [{ a: 'X', b: 'DEF' }] },
    },
  },
  {
    line: 'A derived child reads the object default',
    scene: {
      id: 'requirements/derived-child-reads-object-default',
      origin: 'The child reads a key supplied by its parent.',
      schema: { type: 'object', properties: { o: objectWithDerivedChild } },
      load: {},
      steps: [],
      probes: ['value '],
      modes: ['sequential', 'fresh'],
      state: 'expected',
      expected: { 'value ': { o: { x: 'X1', z: 'Z1' } } },
    },
  },
  {
    line: 'A sibling selects the object default before a derived child runs',
    scene: {
      id: 'requirements/sibling-selects-object-default-before-derived-child',
      origin:
        'A sibling selects the default from an allOf fragment and the sibling of the derived child takes its own default.',
      schema: {
        type: 'object',
        properties: {
          k: { type: 'boolean' },
          o: {
            type: 'object',
            properties: {
              x: { type: 'string' },
              y: { type: 'string', default: 'Y0' },
              z: {
                type: 'string',
                controls: { derived: "../y === 'Y1' ? 'Z1' : 'Z0'" },
              },
            },
          },
        },
        allOf: [
          {
            controls: { active: './k === true' },
            properties: { o: { type: 'object', default: { x: 'X1' } } },
          },
        ],
      },
      load: { k: true },
      steps: [],
      probes: ['value '],
      modes: ['sequential', 'fresh'],
      state: 'expected',
      expected: { 'value ': { k: true, o: { x: 'X1', y: 'Y0', z: 'Z0' } } },
    },
  },
  {
    line: 'An entering object takes its default before a derived child runs',
    scene: {
      id: 'requirements/new-object-default-before-derived-child',
      origin:
        'A caller write admits the object and its default supplies the child rule’s input.',
      schema: {
        type: 'object',
        properties: {
          k: { type: 'boolean' },
          o: {
            ...objectWithDerivedChild,
            controls: { active: '../k === true' },
          },
        },
      },
      load: { k: false },
      steps: [{ set: '/k', value: true }],
      probes: ['value '],
      modes: ['sequential', 'fresh'],
      state: 'expected',
      expected: { 'value ': { k: true, o: { x: 'X1', z: 'Z1' } } },
    },
  },
  {
    line: 'A pushed item takes its default before a derived child runs',
    scene: {
      id: 'requirements/pushed-item-default-before-derived-child',
      origin:
        'An appended empty position receives its object default before evaluating the item rule.',
      schema: {
        type: 'object',
        properties: { arr: { type: 'array', items: objectWithDerivedChild } },
      },
      load: { arr: [] },
      steps: [{ push: '/arr', value: undefined }],
      probes: ['value '],
      modes: ['sequential', 'fresh'],
      state: 'expected',
      expected: { 'value ': { arr: [{ x: 'X1', z: 'Z1' }] } },
    },
  },
  {
    line: 'A derived grandchild reads the object default',
    scene: {
      id: 'requirements/derived-grandchild-reads-object-default',
      origin:
        'A grandchild reads the ancestor default in a clean ordered pass.',
      schema: {
        type: 'object',
        properties: {
          o: {
            type: 'object',
            default: { x: 'X1' },
            properties: {
              x: { type: 'string' },
              p: {
                type: 'object',
                properties: {
                  z: { type: 'string', controls: { derived: '../../x' } },
                },
              },
            },
          },
        },
      },
      load: {},
      steps: [],
      probes: ['value '],
      modes: ['sequential', 'fresh'],
      state: 'expected',
      expected: { 'value ': { o: { x: 'X1', p: { z: 'X1' } } } },
    },
  },
  {
    line: 'An object takes its default before a child reading elsewhere runs',
    scene: {
      id: 'requirements/object-default-before-child-reading-outside',
      origin: 'The child depends on a field outside the receiving object.',
      schema: {
        type: 'object',
        properties: {
          q: { type: 'string' },
          o: {
            ...objectWithDerivedChild,
            properties: {
              x: { type: 'string' },
              z: { type: 'string', controls: { derived: '../../q' } },
            },
          },
        },
      },
      load: { q: 'Q' },
      steps: [],
      probes: ['value '],
      modes: ['sequential', 'fresh'],
      state: 'expected',
      expected: { 'value ': { q: 'Q', o: { x: 'X1', z: 'Q' } } },
    },
  },
  {
    line: 'A child injects a value supplied by its object default',
    scene: {
      id: 'requirements/child-injects-from-object-default',
      origin:
        'The child’s injectTo receives a key supplied by the object default.',
      schema: {
        type: 'object',
        properties: {
          o: {
            ...objectWithDerivedChild,
            properties: {
              x: {
                type: 'string',
                controls: {
                  injectTo: (value: unknown) => ({
                    '../z': `got-${String(value)}`,
                  }),
                },
              },
              z: { type: 'string' },
            },
          },
        },
      },
      load: {},
      steps: [],
      probes: ['value '],
      modes: ['sequential', 'fresh'],
      state: 'expected',
      expected: { 'value ': { o: { x: 'X1', z: 'got-X1' } } },
    },
  },
];
