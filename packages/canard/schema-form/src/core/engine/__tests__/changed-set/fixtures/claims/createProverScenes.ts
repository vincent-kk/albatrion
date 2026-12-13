import { mountForm } from '../corpus/mountForm';
import type { CorpusScene } from '../corpus/types';
import { requireAt, writeAt } from '../corpus/writeAt';

/** One scene of the prover's section 8 with the pointers whose facts it reads. */
export interface ProverScene {
  readonly scene: CorpusScene;
  readonly pointers: readonly string[];
}

/**
 * The eight scenes the prover's review of the one-rule design names in its section 8, built on
 * the present code. Each is named by its number in that section.
 * @returns The scenes by number
 */
export function createProverScenes(): Readonly<Record<string, ProverScene>> {
  const recursiveNode = {
    type: 'object',
    properties: {
      tag: { type: 'string' },
      next: { $ref: '#/$defs/node', controls: { active: '../tag === "x"' } },
    },
  } as const;
  return {
    1: {
      scene: {
        name: '1 a gate that declares the derived of d turns off',
        mount: () =>
          mountForm(
            {
              type: 'object',
              properties: {
                on: { type: 'boolean' },
                a: { type: 'string' },
                d: { type: 'string' },
              },
              allOf: [
                {
                  controls: { active: './on' },
                  properties: { d: { controls: { derived: '../a' } } },
                },
              ],
            },
            { on: true, a: 'x' },
          ),
        steps: [writeAt('/on', false)],
      },
      pointers: ['/on', '/a', '/d'],
    },
    2: {
      scene: {
        name: '2 a held formula cell, then an unrelated write',
        mount: () =>
          mountForm(
            {
              type: 'object',
              properties: {
                a: { type: 'number' },
                d: { type: 'number', controls: { derived: '../a' } },
                b: { type: 'number' },
              },
            },
            { a: 1, d: 1, b: 0 },
          ),
        steps: [writeAt('/b', 1)],
      },
      pointers: ['/a', '/d', '/b'],
    },
    '2b': {
      scene: {
        name: '2b a formula cell evaluated at the load, then an unrelated write',
        mount: () =>
          mountForm(
            {
              type: 'object',
              properties: {
                a: { type: 'number' },
                d: { type: 'number', controls: { derived: '../a' } },
                b: { type: 'number' },
              },
            },
            { a: 1, b: 0 },
          ),
        steps: [writeAt('/b', 1)],
      },
      pointers: ['/a', '/d', '/b'],
    },
    '2c': {
      scene: {
        name: '2c a formula cell evaluated by a write, then an unrelated write',
        mount: () =>
          mountForm(
            {
              type: 'object',
              properties: {
                a: { type: 'number' },
                d: { type: 'number', controls: { derived: '../a' } },
                b: { type: 'number' },
              },
            },
            { a: 1, d: 1, b: 0 },
          ),
        steps: [writeAt('/a', 2), writeAt('/b', 1)],
      },
      pointers: ['/a', '/d', '/b'],
    },
    3: {
      scene: {
        name: '3 a derived object that differs only in key order',
        mount: () =>
          mountForm(
            {
              type: 'object',
              properties: {
                flip: { type: 'boolean' },
                d: {
                  type: 'object',
                  properties: { a: { type: 'number' }, b: { type: 'number' } },
                  controls: { derived: '../flip ? ({ b: 2, a: 1 }) : ({ a: 1, b: 2 })' },
                },
              },
            },
            { flip: false },
          ),
        steps: [writeAt('/flip', true)],
      },
      pointers: ['/flip', '/d', '/d/a', '/d/b'],
    },
    4: {
      scene: {
        name: '4 a two-field derived loop beside a derived list that grows through discovery',
        mount: () =>
          mountForm(
            {
              type: 'object',
              properties: {
                n: { type: 'number' },
                x: { type: 'number', controls: { derived: '(../y ?? 0) + 0' } },
                y: { type: 'number', controls: { derived: '../x ?? ../n' } },
                list: {
                  type: 'array',
                  items: { type: 'number' },
                  controls: { derived: '../n > 1 ? [1, 2, 3] : [1]' },
                },
              },
            },
            { n: 0 },
          ),
        steps: [writeAt('/n', 2), writeAt('/n', 0)],
      },
      pointers: ['/n', '/x', '/y', '/list', '/list/1', '/list/2'],
    },
    5: {
      scene: {
        name: '5 a gated recursive object, then its tag, then an unrelated write',
        mount: () =>
          mountForm(
            {
              type: 'object',
              $defs: { node: recursiveNode },
              properties: {
                on: { type: 'boolean' },
                other: { type: 'number' },
                node: { $ref: '#/$defs/node', controls: { active: '../on' } },
              },
            },
            { on: true },
          ),
        steps: [writeAt('/node/tag', 'x'), writeAt('/other', 1)],
      },
      pointers: ['/node', '/node/tag', '/node/next', '/node/next/tag', '/node/next/next'],
    },
    '4b': {
      scene: {
        name: '4b a two-field derived loop the write does not reach, beside a derived list that grows',
        mount: () =>
          mountForm(
            {
              type: 'object',
              properties: {
                n: { type: 'number' },
                x: { type: 'number', controls: { derived: '(../y ?? 0) + 0' } },
                y: { type: 'number', controls: { derived: '../x ?? 5' } },
                list: {
                  type: 'array',
                  items: { type: 'number' },
                  controls: { derived: '../n > 1 ? [1, 2, 3] : [1]' },
                },
              },
            },
            { n: 0 },
          ),
        steps: [writeAt('/n', 2), writeAt('/n', 0)],
      },
      pointers: ['/n', '/x', '/y', '/list'],
    },
    '5b': {
      scene: {
        name: '5b an ungated recursive object, then its tag, then an unrelated write',
        mount: () =>
          mountForm(
            {
              type: 'object',
              $defs: {
                node: {
                  type: 'object',
                  properties: { tag: { type: 'string' }, next: { $ref: '#/$defs/node' } },
                },
              },
              properties: { other: { type: 'number' }, node: { $ref: '#/$defs/node' } },
            },
            { node: {} },
          ),
        steps: [
          writeAt('/node/tag', 'x'),
          writeAt('/other', 1),
          writeAt('/node', { next: { next: { tag: 'y' } } }),
          writeAt('/other', 2),
        ],
      },
      pointers: ['/node', '/node/next', '/node/next/next', '/node/next/next/tag'],
    },
    '5c': {
      scene: {
        name: '5c a recursive tree (causalBudgetTree next, own, 3) whose gated places are demanded, then two unrelated writes',
        mount: () =>
          mountForm(
            {
              type: 'object',
              $defs: {
                node: {
                  type: 'object',
                  properties: {
                    level: { type: 'number', controls: { derived: '../../level - 1' } },
                    next: { $ref: '#/$defs/node', controls: { active: '../level > 0' } },
                  },
                },
              },
              properties: {
                other: { type: 'number' },
                node: {
                  $ref: '#/$defs/node',
                  allOf: [{ properties: { level: { controls: { derived: '3' } } } }],
                },
              },
            },
            { node: {} },
          ),
        steps: [writeAt('/other', 1), writeAt('/other', 2)],
      },
      pointers: ['/node', '/node/next', '/node/next/next', '/node/next/next/next'],
    },
    6: {
      scene: {
        name: "6 a mixed union with property '0' and item 0, gated off and on through its value",
        mount: () =>
          mountForm(
            {
              type: 'object',
              properties: {
                k: { type: 'number' },
                m: {
                  type: ['object', 'array'],
                  properties: { '0': { type: 'string', controls: { active: '../../k === 0' } } },
                  items: { type: 'string' },
                },
              },
            },
            { k: 0, m: { '0': 'a' } },
          ),
        steps: [
          writeAt('/m', ['b']),
          writeAt('/k', 1),
          writeAt('/m', { '0': 'c' }),
          writeAt('/k', 0),
        ],
      },
      pointers: ['/m', '/m/0'],
    },
    7: {
      scene: {
        name: '7 a terminal host between two fields opens',
        mount: () =>
          mountForm(
            {
              type: 'object',
              properties: {
                on: { type: 'boolean' },
                before: { type: 'string' },
                host: {
                  type: 'object',
                  properties: { k: { type: 'string' } },
                  allOf: [{ controls: { active: '../on' }, options: { terminal: true } }],
                },
                after: { type: 'string' },
              },
            },
            { on: true, before: 'b', host: { k: 'a' }, after: 'c' },
          ),
        steps: [writeAt('/on', false), writeAt('/on', true)],
      },
      pointers: ['/before', '/host', '/host/k', '/after'],
    },
    8: {
      scene: {
        name: '8 a not live field whose node type a gate changes',
        mount: () =>
          mountForm(
            {
              type: 'object',
              properties: {
                on: { type: 'boolean' },
                k: { type: 'number' },
                box: {
                  type: ['object', 'string'],
                  controls: { active: '../on' },
                  properties: { a: { type: 'string' } },
                  allOf: [{ controls: { active: '../k === 1' }, type: 'string' }],
                },
              },
            },
            { on: false, k: 0 },
          ),
        steps: [
          writeAt('/k', 1),
          writeAt('/k', 0),
          ['/on <- true, then /k <- 1 in one batch', (root) =>
            root.batch!(() => {
              requireAt(root, '/on').setValue(true);
              requireAt(root, '/k').setValue(1);
            })],
        ],
      },
      pointers: ['/box', '/box/a'],
    },
    '8b': {
      scene: {
        name: '8b a field under a not live parent whose node type a gate changes',
        mount: () =>
          mountForm(
            {
              type: 'object',
              properties: {
                on: { type: 'boolean' },
                k: { type: 'number' },
                outer: {
                  type: 'object',
                  controls: { active: '../on' },
                  properties: {
                    box: {
                      type: ['object', 'string'],
                      properties: { a: { type: 'string' } },
                      allOf: [{ controls: { active: '../../k === 1' }, type: 'string' }],
                    },
                  },
                },
              },
            },
            { on: false, k: 0 },
          ),
        steps: [writeAt('/k', 1), writeAt('/k', 0)],
      },
      pointers: ['/outer', '/outer/box', '/outer/box/a'],
    },
    '8c': {
      scene: {
        name: '8c a live field under a parent that turns not live, then a gate changes its node type',
        mount: () =>
          mountForm(
            {
              type: 'object',
              properties: {
                on: { type: 'boolean' },
                k: { type: 'number' },
                outer: {
                  type: 'object',
                  controls: { active: '../on' },
                  properties: {
                    box: {
                      type: ['object', 'string'],
                      properties: { a: { type: 'string' } },
                      allOf: [{ controls: { active: '../../k === 1' }, type: 'string' }],
                    },
                  },
                },
              },
            },
            { on: true, k: 0, outer: { box: { a: 'a' } } },
          ),
        steps: [writeAt('/on', false), writeAt('/k', 1), writeAt('/k', 0)],
      },
      pointers: ['/outer', '/outer/box', '/outer/box/a'],
    },
    '8d': {
      scene: {
        name: '8d a live field that turns not live, then a gate changes its node type',
        mount: () =>
          mountForm(
            {
              type: 'object',
              properties: {
                on: { type: 'boolean' },
                k: { type: 'number' },
                box: {
                  type: ['object', 'string'],
                  controls: { active: '../on' },
                  properties: { a: { type: 'string' } },
                  allOf: [{ controls: { active: '../k === 1' }, type: 'string' }],
                },
              },
            },
            { on: true, k: 0, box: { a: 'a' } },
          ),
        steps: [writeAt('/on', false), writeAt('/k', 1), writeAt('/k', 0)],
      },
      pointers: ['/box', '/box/a'],
    },
  };
}
