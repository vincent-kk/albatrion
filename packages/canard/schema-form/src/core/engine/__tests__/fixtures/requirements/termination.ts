import { ABSENT } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';
import { FormErrorCode } from '@/schema-form/errors';

import type { InjectContext } from '../../../foundations/types/controls';
import type { RequirementEntry } from './types';

/**
 * The array index of an item rule's source, read from the source's data path (`/items/<index>/...`).
 * @param context - The context the engine passes to the item's `inject`
 * @returns The index of the item that holds the source
 */
const itemIndex = (context: InjectContext<unknown>): number =>
  Number(context.dataPath.split('/')[2]);

/**
 * Family 14 of the settlement requirement sheet: forms with a cycle through rules, or that create nodes without end.
 * A settlement must return. The readings of settling cycles are recorded.
 */
export const terminationEntries: readonly RequirementEntry[] = [
  {
    line: 'settlement/branch-injection-feedback-settles',
    scene: {
      id: 'requirements/derived-discriminator-whose-branch-injects-its-input',
      origin:
        'A derived discriminator selects a branch whose inject writes the discriminator input back',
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
                    controls: { inject: () => ({ '/x': 0 }) },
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
    line: 'settlement/derived-cycle-with-recreated-handler-settles',
    scene: {
      id: 'requirements/inject-of-a-node-a-derived-cycle-recreates',
      origin:
        'A settling derived cycle passes through a value that removes and recreates a node with an inject',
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
                controls: { inject: () => ({ '/log': 'LEAK' }) },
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
    line: 'settlement/linked-derived-cycles-settle',
    scene: {
      id: 'requirements/two-derived-cycles-joined-by-a-created-inject',
      origin:
        'A derived cycle creates a node whose inject feeds a second derived cycle and the first one',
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
              inject: () => ({ '/k': 1 }),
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
    line: 'budget/self-appending-item-injection-exhausts-budget',
    scene: {
      id: 'requirements/item-inject-that-appends-an-item-like-itself',
      origin:
        'The inject of each item writes an array one item longer whose last item fires the same rule',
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
                    inject: (
                      value: unknown,
                      context: InjectContext<unknown>,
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
        iterations: 64,
        'value /items': [],
      },
      decided: {
        sequential: {
          thrown: [`0 ${FormErrorCode.BudgetExceeded}`],
          budget: 'wave',
          iterations: 1027,
          'value /items': [],
        },
      },
    },
  },
  {
    line: 'budget/recursive-default-expansion-exhausts-budget',
    scene: {
      id: 'requirements/recursive-child-whose-default-opens-the-next-child',
      origin:
        'A recursive object whose child appears when the flag is 1 and takes the flag default 1',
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
        thrown: [`load ${FormErrorCode.BudgetExceeded}`],
        budget: 'default',
        iterations: undefined,
      },
      decided: {
        sequential: {
          thrown: [`load ${FormErrorCode.BudgetExceeded}`],
          budget: 'structure',
          iterations: undefined,
        },
      },
    },
  },
  {
    line: 'budget/injection-moving-trigger-exhausts-budget',
    scene: {
      id: 'requirements/item-inject-that-moves-the-trigger-to-a-new-item',
      origin:
        'The inject of each item writes an array one item longer that clears its own trigger and sets it on the new last item',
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
                    inject: (
                      value: unknown,
                      context: InjectContext<unknown>,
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
        iterations: 64,
        'value /items': [],
      },
      decided: {
        sequential: {
          thrown: [`0 ${FormErrorCode.BudgetExceeded}`],
          budget: 'wave',
          iterations: 1028,
          'value /items': [],
        },
      },
    },
  },
  {
    line: 'budget/moving-default-trigger-exhausts-injection-budget',
    scene: {
      id: 'requirements/item-trigger-default-that-moves-to-a-new-item',
      origin:
        'A gated child of each item takes a default whose inject writes an array one item longer that moves the gate to the new item',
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
                        inject: (
                          value: unknown,
                          context: InjectContext<unknown>,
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
        iterations: 64,
        'value /items': [],
      },
      decided: {
        sequential: {
          thrown: [`0 ${FormErrorCode.BudgetExceeded}`],
          budget: 'wave',
          iterations: 1029,
          'value /items': [],
        },
      },
    },
  },
  {
    line: 'derived-order/settling-cycle-recalculates-edited-target',
    scene: {
      id: 'requirements/settling-derived-cycle-revisits-an-edited-target',
      origin:
        'An input change recalculates a caller-edited target in a settling derived cycle.',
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
    line: 'settlement/child-selected-ancestor-default-must-terminate',
    scene: {
      id: 'requirements/ancestor-default-selected-by-a-child-default',
      origin:
        'An ancestor default whose gate reads a derived copy of its own child default',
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
        sequential: { 'value /g': 'A', 'value /o': { a: 'A' } },
      },
      reason:
        'The ancestor default reads g, whose derived rule reads a child of that ancestor. The cycle requires termination only.',
    },
  },
  {
    line: 'settlement/self-reading-default-in-derived-chain-must-terminate',
    scene: {
      id: 'requirements/self-reading-default-before-a-chain-settles',
      origin:
        'A default whose gate reads its own field and the end of a two-step derived chain is chosen before the chain settles',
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
          'value /p': 'STALE',
          thrown: [],
        },
      },
      reason:
        'The active of the field hides it during load, so the default of the applied fragment is not taken and nothing cycles. The write shows the field while the chain still holds its old end, so the default is taken; the chain then turns the fragment off and the field keeps the value it took.',
    },
  },
  {
    line: 'event-rules/presence-cycle-injects-before-field-leaves',
    scene: {
      id: 'requirements/inject-of-a-node-inside-a-presence-cycle',
      origin:
        'A node present only on a pass of a presence cycle fires an inject whose write supports the cycle',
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
              inject: () => ({ '../log': 'LEAKED' }),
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
      decided: {
        sequential: {
          thrown: [],
          'value /log': 'LEAKED',
          'value /a': ABSENT,
          'inactive /a': ['TMP'],
        },
      },
    },
  },
  {
    line: 'settlement/created-injection-resolves-cycle-and-recalculates-reader',
    scene: {
      id: 'requirements/cycle-through-an-inject-found-after-a-derived-reader',
      origin:
        'A cycle that closes through the inject of a node it creates, read by a derived value the user edited',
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
              inject: () => ({ '../q': 2 }),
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
      decided: {
        sequential: {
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
          'inactive /r': ['R'],
        },
      },
    },
  },
  {
    line: 'event-rules/appearing-injection-closes-its-own-gate',
    scene: {
      id: 'requirements/inject-of-an-appearing-node-undoes-its-gate',
      origin:
        'The inject of a node that appears writes back the input of its own gate',
      schema: {
        type: 'object',
        properties: {
          x: { type: 'number' },
          s: {
            type: 'number',
            default: 0,
            controls: {
              active: '../x === 1',
              inject: (value: unknown) => ({ '../x': value }),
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
      decided: {
        sequential: {
          thrown: [],
          'value /x': 0,
          'value /s': ABSENT,
          'inactive /s': [0],
        },
      },
    },
  },
];
