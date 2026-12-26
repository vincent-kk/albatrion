import type { RequirementEntry } from './types';

/** Object default read by a derived child through its sibling. */
const objectWithDerivedChild = {
  type: 'object',
  default: { x: 'X1' },
  properties: {
    x: { type: 'string' },
    z: { type: 'string', controls: { derived: "../x === 'X1' ? 'Z1' : 'Z0'" } },
  },
} as const;

/**
 * Family 9 of the settlement requirement sheet: defaults of an object and of its children, where the ancestor's
 * default is selected by a gate that reads a fill or a value of the same settlement, and a position that a rule's
 * write creates. A child's own default comes first, and an ancestor's default gives only what no child default states and
 * only when the object appears. The default choices family checks the same precedence in
 * `defaults/selected-ancestor-fills-before-child`.
 */
export const parentChildDefaultEntries: readonly RequirementEntry[] = [
  {
    line: 'defaults/partial-ancestor-default-fills-before-child-defaults',
    scene: {
      id: 'requirements/partial-ancestor-default-over-child-defaults',
      origin:
        'An ancestor default that names one key, selected by a filled gate, leaves the defaults of both children',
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
      expected: { 'value /o': { a: 'C', b: 'Q' } },
    },
  },
  {
    line: 'defaults/absent-object-selects-ancestor-default',
    scene: {
      id: 'requirements/ancestor-default-gated-on-its-own-absence',
      origin:
        'A child default gives the object a value, so the ancestor default that waits for its absence does not apply',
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
      expected: { 'value /o': { a: 'C' } },
    },
  },
  {
    line: 'defaults/derived-array-creates-item-that-takes-default',
    scene: {
      id: 'requirements/default-of-a-position-a-derived-write-creates',
      origin:
        'An item position that a derived array write creates takes its default',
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
    line: 'defaults/derived-child-reads-object-default',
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
    line: 'defaults/sibling-selects-object-default-before-derived-child',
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
    line: 'defaults/entering-object-fills-before-derived-child',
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
    line: 'defaults/pushed-item-fills-before-derived-child',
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
    line: 'defaults/derived-grandchild-reads-object-default',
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
    line: 'defaults/object-fills-before-child-reading-outside',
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
    line: 'defaults/child-injects-from-object-default',
    scene: {
      id: 'requirements/child-injects-from-object-default',
      origin:
        'The child’s inject receives a key supplied by the object default.',
      schema: {
        type: 'object',
        properties: {
          o: {
            ...objectWithDerivedChild,
            properties: {
              x: {
                type: 'string',
                controls: {
                  inject: (value: unknown) => ({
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
