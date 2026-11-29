import { ABSENT } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';
import { FormErrorCode } from '@/schema-form/errors';

import type { InjectToContext } from '../../../../types/controls';
import type { RequirementEntry } from './types';

/**
 * The array index of an item rule's source, read from the source's data path (`/items/<index>/...`).
 * @param context - The context the engine passes to the item's `injectTo`
 * @returns The index of the item that holds the source
 */
const itemIndex = (context: InjectToContext<unknown>): number =>
  Number(context.dataPath.split('/')[2]);

/**
 * Family 14 of the settlement requirement sheet: forms with a cycle through rules, or that create nodes without end.
 * A settlement must return. The readings of settling cycles are recorded.
 */
export const terminationEntries: readonly RequirementEntry[] = [
  {
    line: 'order attack M5B',
    scene: {
      id: 'requirements/derived-discriminator-whose-branch-injects-its-input',
      origin:
        'attack on the dependency-order model M5B: a derived discriminator selects a branch whose injectTo writes the discriminator input back',
      schema: {
        type: 'object',
        properties: {
          x: { type: 'number' },
          u: {
            type: 'object',
            properties: {
              tag: {
                type: 'number',
                controls: { derived: '../../x === 1 ? 1 : 0' },
              },
            },
            oneOf: [
              { properties: { tag: { const: 0 } } },
              {
                properties: {
                  tag: { const: 1 },
                  e: {
                    type: 'string',
                    default: 'on',
                    controls: { injectTo: () => ({ '/x': 0 }) },
                  },
                },
              },
            ],
          },
        },
      },
      load: { x: 0, u: { tag: 0 } },
      steps: [{ set: '/x', value: 1 }],
      probes: [],
      modes: ['sequential'],
      state: 'expected',
      expected: {},
    },
  },
  {
    line: 'order attack M6',
    scene: {
      id: 'requirements/inject-of-a-node-a-derived-cycle-recreates',
      origin:
        'attack on the dependency-order model M6: a settling derived cycle passes through a value that removes and recreates a node with an injectTo',
      schema: {
        type: 'object',
        properties: {
          go: { type: 'number' },
          log: { type: 'string' },
          p: {
            type: 'number',
            controls: { derived: '../go === 1 && ../q === 0 ? 99 : 2' },
          },
          q: {
            type: 'number',
            controls: { derived: '../p >= 99 || ../q === 1 ? 1 : 0' },
          },
          boxNumber: { type: 'number', controls: { active: '../p === 99' } },
          box: {
            type: 'object',
            controls: { active: '../p !== 99' },
            properties: {
              sub: {
                type: 'string',
                controls: { injectTo: () => ({ '/log': 'LEAK' }) },
              },
            },
          },
        },
      },
      load: { go: 0, log: 'CLEAN', box: { sub: 'ok' } },
      steps: [{ set: '/go', value: 1 }],
      probes: [],
      modes: ['sequential'],
      state: 'expected',
      expected: {},
    },
  },
  {
    line: 'order attack M7',
    scene: {
      id: 'requirements/two-derived-cycles-joined-by-a-created-inject',
      origin:
        'attack on the dependency-order model M7: a derived cycle creates a node whose injectTo feeds a second derived cycle and the first one',
      schema: {
        type: 'object',
        properties: {
          go: { type: 'number' },
          k: { type: 'number' },
          a: {
            type: 'number',
            controls: {
              derived: '../go === 1 ? (../k === 1 && ../b === 1 ? 2 : 99) : 0',
            },
          },
          b: {
            type: 'number',
            controls: { derived: '../a >= 1 || ../b === 1 ? 1 : 0' },
          },
          s: {
            type: 'number',
            default: 1,
            controls: { active: '../a >= 1' },
          },
          sub: {
            type: 'string',
            controls: {
              active: '../s === 1',
              injectTo: () => ({ '/k': 1 }),
            },
          },
          y: {
            type: ['string', 'null'],
            controls: { derived: '../a === 99 ? null : undefined' },
          },
          b1: {
            type: 'number',
            controls: { derived: '../k === 0 || ../b2 === 1 ? 1 : 0' },
          },
          b2: {
            type: 'number',
            controls: { derived: '../b1 === 1 ? 1 : 0' },
          },
        },
      },
      load: { go: 0, k: 0, y: 'KEEP' },
      steps: [{ set: '/go', value: 1 }],
      probes: [],
      modes: ['sequential'],
      state: 'expected',
      expected: {},
    },
  },
  {
    line: 'order attack M11',
    scene: {
      id: 'requirements/item-inject-that-appends-an-item-like-itself',
      origin:
        'attack on the dependency-order model M11: the injectTo of each item writes an array one item longer whose last item fires the same rule',
      schema: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                v: {
                  type: 'number',
                  controls: {
                    injectTo: (
                      value: unknown,
                      context: InjectToContext<unknown>,
                    ) =>
                      value === 1
                        ? {
                            '/items': Array.from(
                              { length: itemIndex(context) + 2 },
                              () => ({ v: 1 }),
                            ),
                          }
                        : {},
                  },
                },
              },
            },
          },
        },
      },
      load: { items: [] },
      steps: [{ set: '/items', value: [{ v: 1 }] }],
      probes: ['thrown', 'budget', 'iterations', 'value /items'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        thrown: [`0 ${FormErrorCode.BudgetExceeded}`],
        budget: 'inject',
        iterations: 50,
        'value /items': [{ v: 1 }],
      },
    },
  },
  {
    line: 'pass attack P13',
    scene: {
      id: 'requirements/recursive-child-whose-default-opens-the-next-child',
      origin:
        'attack on the consistent-pass model P13: a recursive object whose child appears when the flag is 1 and takes the flag default 1',
      schema: {
        type: 'object',
        $defs: {
          node: {
            type: 'object',
            properties: {
              flag: { type: 'number', default: 1 },
              child: {
                $ref: '#/$defs/node',
                controls: { active: '../flag === 1' },
              },
            },
          },
        },
        properties: {
          flag: { type: 'number' },
          child: {
            $ref: '#/$defs/node',
            controls: { active: '../flag === 1' },
          },
        },
      },
      load: { flag: 1 },
      steps: [],
      probes: ['thrown', 'budget', 'iterations'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        thrown: [`load ${FormErrorCode.RecursiveShapeDiverged}`],
        budget: 'default',
        iterations: undefined,
      },
    },
  },
  {
    line: 'model audit F3',
    scene: {
      id: 'requirements/item-inject-that-moves-the-trigger-to-a-new-item',
      origin:
        'audit of the proposal model F3: the injectTo of each item writes an array one item longer that clears its own trigger and sets it on the new last item',
      schema: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                v: {
                  type: 'number',
                  controls: {
                    injectTo: (
                      value: unknown,
                      context: InjectToContext<unknown>,
                    ) =>
                      value === 1
                        ? {
                            '/items': Array.from(
                              { length: itemIndex(context) + 2 },
                              (_, index) => ({
                                v: index === itemIndex(context) + 1 ? 1 : 0,
                              }),
                            ),
                          }
                        : {},
                  },
                },
              },
            },
          },
        },
      },
      load: { items: [] },
      steps: [{ set: '/items', value: [{ v: 1 }] }],
      probes: ['thrown', 'budget', 'iterations', 'value /items'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        thrown: [`0 ${FormErrorCode.BudgetExceeded}`],
        budget: 'inject',
        iterations: 50,
        'value /items': [{ v: 1 }],
      },
    },
  },
  {
    line: 'order attack N4',
    scene: {
      id: 'requirements/item-trigger-default-that-moves-to-a-new-item',
      origin:
        'attack on the dependency-order model N4: a gated child of each item takes a default whose injectTo writes an array one item longer that moves the gate to the new item',
      schema: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                v: { type: 'number' },
                trig: {
                  type: 'object',
                  controls: { active: '../v === 1' },
                  properties: {
                    w: {
                      type: 'number',
                      default: 1,
                      controls: {
                        injectTo: (
                          value: unknown,
                          context: InjectToContext<unknown>,
                        ) =>
                          value === 1
                            ? {
                                '/items': Array.from(
                                  { length: itemIndex(context) + 2 },
                                  (_, index) => ({
                                    v: index === itemIndex(context) + 1 ? 1 : 0,
                                  }),
                                ),
                              }
                            : {},
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      load: { items: [] },
      steps: [{ set: '/items', value: [{ v: 1 }] }],
      probes: ['thrown', 'budget', 'iterations', 'value /items'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        thrown: [`0 ${FormErrorCode.BudgetExceeded}`],
        budget: 'inject',
        iterations: 2,
        'value /items': [{ v: 1 }],
      },
    },
  },
  {
    line: 'B9',
    scene: {
      id: 'requirements/settling-derived-cycle-revisits-an-edited-target',
      origin:
        'attacker scene B9: the requirement to keep the edit was withdrawn because the two derived rules form a declared cycle. The cycle terminates without an error and the readings record what it commits.',
      schema: {
        type: 'object',
        properties: {
          a: { type: 'number' },
          x: {
            type: 'number',
            controls: { derived: '../a === 9 && ../y === 0 ? 99 : 2' },
          },
          y: {
            type: 'number',
            controls: { derived: '../x >= 99 || ../y === 1 ? 1 : 0' },
          },
        },
      },
      load: { a: 1 },
      steps: [
        { set: '/x', value: 50 },
        { note: 'edited' },
        { set: '/a', value: 9 },
      ],
      probes: ['thrown', 'value /x', 'value /y', 'refresh /x'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        'edited: thrown': [],
        'edited: value /x': 50,
        'edited: value /y': 0,
        'edited: refresh /x': true,
        thrown: [],
        'value /x': 2,
        'value /y': 1,
        'refresh /x': true,
      },
    },
  },
  {
    line: 'pass attack P10',
    scene: {
      id: 'requirements/ancestor-default-selected-by-a-child-default',
      origin:
        'attack on the consistent-pass model P10: an ancestor default whose gate reads a derived copy of its own child default',
      schema: {
        type: 'object',
        properties: {
          o: {
            type: 'object',
            properties: {
              a: { type: 'string', default: 'A' },
              b: { type: 'string' },
            },
          },
          g: { type: 'string', controls: { derived: '../o/a' } },
        },
        allOf: [
          {
            controls: { active: "./g === 'A'" },
            properties: { o: { default: { a: 'A', b: 'B' } } },
          },
        ],
      },
      load: {},
      steps: [],
      probes: ['value /g', 'value /o'],
      modes: ['sequential'],
      state: 'open',
      pinned: {
        sequential: { 'value /g': 'A', 'value /o': { a: 'A', b: 'B' } },
      },
      reason:
        'The ancestor default reads g, whose derived rule reads a child of that ancestor. The cycle requires termination only.',
    },
  },
  {
    line: 'model attack C1',
    scene: {
      id: 'requirements/self-reading-default-before-a-chain-settles',
      origin:
        'attack on the proposal model C1: a default whose gate reads its own field and the end of a two-step derived chain is chosen before the chain settles',
      schema: {
        type: 'object',
        properties: {
          k: { type: 'boolean' },
          a: { type: 'number' },
          d1: { type: 'number', controls: { derived: '../a' } },
          d2: { type: 'number', controls: { derived: '../d1' } },
          p: { type: 'string', controls: { active: '../k === true' } },
        },
        allOf: [
          {
            controls: { active: './p === undefined && ./d2 === 1' },
            properties: { p: { type: 'string', default: 'STALE' } },
          },
        ],
      },
      load: { k: false, a: 1 },
      steps: [{ set: '', value: { k: true, a: 2 }, merge: true }],
      probes: ['thrown', 'value /d2', 'value /p'],
      modes: ['sequential'],
      state: 'open',
      pinned: {
        sequential: {
          'value /d2': 2,
          'value /p': undefined,
          thrown: [`load ${FormErrorCode.BudgetExceeded}`],
        },
      },
      reason:
        'The condition is the only declaration that admits the field during load and the default turns the condition off. This cycle requires termination only.',
    },
  },
  {
    line: 'B4',
    scene: {
      id: 'requirements/inject-of-a-node-inside-a-presence-cycle',
      origin:
        'attacker scene B4: a node present only on a pass of a presence cycle fires an injectTo whose write supports the cycle',
      schema: {
        type: 'object',
        properties: {
          go: { type: 'boolean' },
          log: { type: 'string' },
          a: {
            type: 'string',
            default: 'TMP',
            controls: {
              active: '../go === true && ../b === undefined',
              injectTo: () => ({ '../log': 'LEAKED' }),
            },
          },
          b: {
            type: 'string',
            default: 'on',
            controls: {
              active:
                "(../log === 'LEAKED' || ../b !== undefined) && ../go === true",
            },
          },
        },
      },
      load: { go: false, log: 'clean' },
      steps: [{ set: '/go', value: true }],
      probes: ['thrown', 'value /log', 'value /a', 'inactive /a'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        thrown: [],
        'value /log': 'LEAKED',
        'value /a': ABSENT,
        'inactive /a': [],
      },
    },
  },
  {
    line: 'B5',
    scene: {
      id: 'requirements/cycle-through-an-inject-found-after-a-derived-reader',
      origin:
        'attacker scene B5: a cycle that closes through the injectTo of a node it creates, read by a derived value the user edited',
      schema: {
        type: 'object',
        properties: {
          q: { type: 'number' },
          t: {
            type: 'string',
            controls: { derived: "../r === undefined ? 'off' : 'auto'" },
          },
          r: {
            type: 'string',
            default: 'R',
            controls: { active: '../q === 1' },
          },
          s: {
            type: 'string',
            controls: {
              active: '../r !== undefined',
              injectTo: () => ({ '../q': 2 }),
            },
          },
        },
      },
      load: { q: 2 },
      steps: [
        { set: '/t', value: 'USER' },
        { note: 'edited' },
        { set: '/q', value: 1 },
      ],
      probes: [
        'thrown',
        'names /q',
        'names /r',
        'names /s',
        'names /t',
        'value /t',
        'value /r',
        'inactive /r',
      ],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        'edited: thrown': [],
        'edited: names /q': false,
        'edited: names /r': false,
        'edited: names /s': false,
        'edited: names /t': false,
        'edited: value /t': 'USER',
        'edited: value /r': ABSENT,
        'edited: inactive /r': [],
        thrown: [],
        'names /q': false,
        'names /r': false,
        'names /s': false,
        'names /t': false,
        'value /t': 'off',
        'value /r': ABSENT,
        'inactive /r': [],
      },
    },
  },
  {
    line: 'B6',
    scene: {
      id: 'requirements/inject-of-an-appearing-node-undoes-its-gate',
      origin:
        'attacker scene B6: the injectTo of a node that appears writes back the input of its own gate',
      schema: {
        type: 'object',
        properties: {
          x: { type: 'number' },
          s: {
            type: 'number',
            default: 0,
            controls: {
              active: '../x === 1',
              injectTo: (value: unknown) => ({ '../x': value }),
            },
          },
        },
      },
      load: { x: 0 },
      steps: [{ set: '/x', value: 1 }],
      probes: ['thrown', 'value /x', 'value /s', 'inactive /s'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        thrown: [],
        'value /x': 0,
        'value /s': ABSENT,
        'inactive /s': [],
      },
    },
  },
];
