import type { RequirementEntry } from './types';

/**
 * Family 7 of the settlement requirement sheet: rules of different kinds (a fill, a `derived` value, an
 * a conditional clear, an `injectTo`) act in one settlement where one of them reads or writes what another changes later.
 * The required readings are the state in which every rule saw the final values of what it reads (frame invariant S2).
 */
export const ruleKindOrderEntries: readonly RequirementEntry[] = [
  {
    line: 'event-rules/derived-created-item-injects-into-its-reader',
    scene: {
      id: 'requirements/inject-of-an-item-a-derived-array-creates',
      origin:
        'The injectTo of an item a derived array creates writes back the value a derived reader and a conditional clear read first',
      schema: {
        type: 'object',
        properties: {
          trig: { type: 'number' },
          bonus: { type: 'number' },
          summary: { type: 'number' },
          t: { type: 'number', controls: { derived: '../summary' } },
          y: {
            type: ['string', 'null'],
            controls: {
              derived: '../bonus === 1 && ../summary === 0 ? null : undefined',
            },
          },
          full: {
            type: 'array',
            items: { type: 'object', properties: { a: { type: 'number' } } },
          },
          none: {
            type: 'array',
            items: { type: 'object', properties: { a: { type: 'number' } } },
          },
          items: {
            type: 'array',
            controls: { derived: '../trig === 1 ? ../full : ../none' },
            items: {
              type: 'object',
              properties: {
                a: {
                  type: 'number',
                  controls: { injectTo: () => ({ '/summary': 99 }) },
                },
              },
            },
          },
        },
      },
      load: {
        trig: 0,
        bonus: 0,
        summary: 99,
        y: 'KEEP',
        full: [{ a: 99 }],
        none: [],
      },
      steps: [
        { set: '', value: { trig: 1, bonus: 1, summary: 0 }, merge: true },
      ],
      probes: ['value /items', 'value /summary', 'value /t', 'value /y'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        'value /items': [{ a: 99 }],
        'value /summary': 99,
        'value /t': 99,
        'value /y': null,
      },
    },
  },
  {
    line: 'event-rules/injection-reaches-shaped-item-and-branch',
    scene: {
      id: 'requirements/inject-into-a-branch-and-an-item-a-later-derived-shapes',
      origin:
        'An injectTo writes an item a derived array creates later and a field whose branch a derived discriminator switches later',
      schema: {
        type: 'object',
        properties: {
          s: {
            type: 'number',
            controls: {
              injectTo: (value: unknown) =>
                value === 1
                  ? { '/items/0/tag': 'OK', '/h/val': 'FORTY-TWO' }
                  : {},
            },
          },
          d1: { type: 'number', controls: { derived: '../s' } },
          init: {
            type: 'array',
            items: { type: 'object', properties: { tag: { type: 'string' } } },
          },
          none: {
            type: 'array',
            items: { type: 'object', properties: { tag: { type: 'string' } } },
          },
          items: {
            type: 'array',
            controls: { derived: '../d1 === 1 ? ../init : ../none' },
            items: { type: 'object', properties: { tag: { type: 'string' } } },
          },
          h: {
            type: 'object',
            properties: {
              kind: {
                type: 'string',
                controls: { derived: "../../d1 === 1 ? 'num' : 'str'" },
              },
            },
            oneOf: [
              {
                properties: {
                  kind: { const: 'str' },
                  val: { type: 'string' },
                },
              },
              {
                properties: {
                  kind: { const: 'num' },
                  val: { type: 'string', default: 'ZERO' },
                },
              },
            ],
          },
        },
      },
      load: {
        s: 0,
        init: [{ tag: 'INIT' }],
        none: [],
        h: { kind: 'str', val: 'old' },
      },
      steps: [{ set: '/s', value: 1 }],
      probes: ['thrown', 'value /items', 'value /h'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        thrown: [],
        'value /items': [{ tag: 'OK' }],
        'value /h': { kind: 'num', val: 'FORTY-TWO' },
      },
    },
  },
  {
    line: 'event-rules/derived-source-routes-injection-and-clear',
    scene: {
      id: 'requirements/inject-whose-target-a-derived-source-decides',
      origin:
        'The injectTo chooses a target from its source value and reaches it after a derived reader and conditional clear act on the caller write',
      schema: {
        type: 'object',
        properties: {
          a: { type: 'number' },
          d1: { type: 'number', controls: { derived: '../a' } },
          s: {
            type: 'number',
            controls: {
              derived: '../d1',
              injectTo: (value: unknown) =>
                value === 1 ? { '/m': 'x' } : { '/unused': 'x' },
            },
          },
          m: { type: 'string' },
          unused: { type: 'string' },
          t: { type: 'string', controls: { derived: '../m' } },
          y: {
            type: ['string', 'null'],
            controls: { derived: "../m === 'mid' ? null : undefined" },
          },
        },
      },
      load: { a: 0, m: 'x', y: 'Y' },
      steps: [{ set: '', value: { a: 1, m: 'mid' }, merge: true }],
      probes: ['value /m', 'value /t', 'value /y'],
      modes: ['sequential'],
      state: 'expected',
      expected: { 'value /m': 'x', 'value /t': 'x', 'value /y': null },
    },
  },
  {
    line: 'event-rules/injection-writes-into-derived-selected-branch',
    scene: {
      id: 'requirements/inject-into-a-branch-a-derived-discriminator-opens',
      origin:
        'An injectTo writes under a branch that a derived discriminator of the same write selects',
      schema: {
        type: 'object',
        properties: {
          s: {
            type: 'number',
            controls: {
              injectTo: (value: unknown) =>
                value === 1 ? { '/box/sub': 'HELLO', '/u': 'DONE' } : {},
            },
          },
          kind: {
            type: 'string',
            controls: { derived: "../s === 1 ? 'obj' : 'str'" },
          },
          u: { type: 'string' },
        },
        oneOf: [
          {
            properties: { kind: { const: 'str' } },
          },
          {
            properties: {
              kind: { const: 'obj' },
              box: { type: 'object', properties: { sub: { type: 'string' } } },
            },
          },
        ],
      },
      load: { s: 0, u: 'INIT' },
      steps: [{ set: '/s', value: 1 }],
      probes: ['thrown', 'value /kind', 'value /box', 'value /u'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        thrown: [],
        'value /kind': 'obj',
        'value /box': { sub: 'HELLO' },
        'value /u': 'DONE',
      },
    },
  },
  {
    line: 'event-rules/later-injection-replaces-cleared-value',
    scene: {
      id: 'requirements/unset-before-a-later-inject-supplies-the-target',
      origin:
        'A conditional clear runs before an injection triggered by a derived value replaces the target',
      schema: {
        type: 'object',
        properties: {
          k: { type: 'boolean' },
          a: { type: 'number' },
          d1: {
            type: 'number',
            controls: {
              derived: '../a',
              injectTo: (value: unknown) =>
                value === 1 ? { '/t': 'SAFE' } : {},
            },
          },
          t: {
            type: ['string', 'null'],
            controls: {
              derived:
                "../k === true && (../t === 'BAD' || ../t === null) ? null : undefined",
            },
          },
        },
      },
      load: { k: false, a: 0, t: 'BAD' },
      steps: [{ set: '', value: { k: true, a: 1 }, merge: true }],
      probes: ['value /d1', 'value /t'],
      modes: ['sequential'],
      state: 'expected',
      expected: { 'value /d1': 1, 'value /t': 'SAFE' },
    },
  },
  {
    line: 'event-rules/injection-survives-derived-branch-switch',
    scene: {
      id: 'requirements/inject-into-a-field-whose-branch-switches-later',
      origin:
        'An injectTo writes a field that a derived discriminator recreates in another branch later in the settlement',
      schema: {
        type: 'object',
        properties: {
          s: {
            type: 'number',
            controls: {
              injectTo: (value: unknown) =>
                value === 1 ? { '/h/val': 'FORTY-TWO' } : {},
            },
          },
          d1: { type: 'number', controls: { derived: '../s' } },
          h: {
            type: 'object',
            properties: {
              kind: {
                type: 'string',
                controls: { derived: "../../d1 === 1 ? 'num' : 'str'" },
              },
            },
            oneOf: [
              {
                properties: {
                  kind: { const: 'str' },
                  val: { type: 'string' },
                },
              },
              {
                properties: {
                  kind: { const: 'num' },
                  val: { type: 'string', default: 'ZERO' },
                },
              },
            ],
          },
        },
      },
      load: { s: 0, h: { kind: 'str', val: 'old' } },
      steps: [{ set: '/s', value: 1 }],
      probes: ['thrown', 'value /h'],
      modes: ['sequential'],
      state: 'expected',
      expected: { thrown: [], 'value /h': { kind: 'num', val: 'FORTY-TWO' } },
    },
  },
  {
    line: 'defaults/final-target-takes-default-after-transient-injection',
    scene: {
      id: 'requirements/default-after-a-passing-inject-target',
      origin:
        'A node present only while a derived chain is half settled injects into a field that takes its default when the chain settles',
      schema: {
        type: 'object',
        properties: {
          a: { type: 'number' },
          d1: { type: 'number', controls: { derived: '../a' } },
          d2: { type: 'number', controls: { derived: '../d1' } },
          s: {
            type: 'string',
            controls: {
              active: '../d1 === 1 && ../d2 === 0',
              injectTo: () => ({ '/m': 'TEMP' }),
            },
          },
          m: {
            type: 'string',
            default: 'DEF',
            controls: { active: '../d2 === 1' },
          },
        },
      },
      load: { a: 0 },
      steps: [{ set: '/a', value: 1 }],
      probes: ['value /d2', 'find /s', 'value /m'],
      modes: ['sequential'],
      state: 'expected',
      expected: { 'value /d2': 1, 'find /s': false, 'value /m': 'DEF' },
    },
  },
  {
    line: 'event-rules/injection-replaces-value-cleared-in-same-operation',
    scene: {
      id: 'requirements/unset-on-a-value-an-inject-replaces',
      origin:
        'A conditional clear and an injection from the same operation target the same field',
      schema: {
        type: 'object',
        properties: {
          mode: { type: 'string' },
          s: {
            type: 'number',
            controls: {
              injectTo: (value: unknown) =>
                value === 1 ? { '/t': 'GOOD' } : {},
            },
          },
          t: {
            type: ['string', 'null'],
            controls: {
              derived:
                "../mode === 'strict' && (../t === 'BAD' || ../t === null) ? null : undefined",
            },
          },
        },
      },
      load: { mode: 'loose', s: 0, t: 'BAD' },
      steps: [{ set: '', value: { mode: 'strict', s: 1 }, merge: true }],
      probes: ['value /t'],
      modes: ['sequential'],
      state: 'expected',
      expected: { 'value /t': 'GOOD' },
    },
  },
];
