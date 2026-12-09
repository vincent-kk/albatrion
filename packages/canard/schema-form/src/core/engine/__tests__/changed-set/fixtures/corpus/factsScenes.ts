import { WriteOption } from '../../../../types/value';
import { mountForm } from './mountForm';
import type { CorpusScene, CorpusStep } from './types';
import { requireAt, writeAt } from './writeAt';

/** A batch of refused cyclic writes in the given order (facts scene 3a). */
const cyclicBatch = (paths: readonly string[]): CorpusStep => [
  `batch of cyclic writes ${paths.join(',')}`,
  (root) =>
    root.batch!(() => {
      for (const path of paths) {
        const cyclic: Record<string, unknown> = {};
        cyclic.self = cyclic;
        requireAt(root, path).setValue(cyclic);
      }
    }),
];

/**
 * The scenes of facts-prover-claims.test.ts.txt: each load, its claim's writes and its
 * further writes, applied to one form (the used form of the history method).
 * @returns The facts scenes in the facts file's order
 */
export function createFactsScenes(): CorpusScene[] {
  const s2a = {
    type: 'object',
    properties: {
      a: {
        type: 'object',
        default: {},
        options: { omitEmpty: false },
        controls: { derived: '{x:1}' },
      },
    },
  } as const;
  const s2aAlt = {
    type: 'object',
    properties: {
      t: { type: 'number' },
      a: {
        type: 'object',
        default: {},
        options: { omitEmpty: false },
        controls: { derived: '../t' },
      },
    },
  } as const;
  const s2b = {
    type: 'object',
    properties: {
      x: { type: 'number' },
      y: { type: 'number', controls: { derived: '../x + 1' } },
    },
  } as const;
  const s2c = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      c: {
        type: 'object',
        properties: { k: { type: 'string' } },
        allOf: [{ controls: { active: '../on' }, options: { terminal: true } }],
      },
    },
  } as const;
  const twoObjects = {
    type: 'object',
    properties: { a: { type: 'object' }, b: { type: 'object' } },
  } as const;
  const threeObjects = {
    type: 'object',
    properties: {
      a: { type: 'object' },
      b: { type: 'object' },
      c: { type: 'object' },
    },
  } as const;
  const s3b = {
    type: 'object',
    properties: { list: { type: 'array', items: { type: 'string' } } },
  } as const;
  const s4a = {
    type: 'object',
    properties: { a: { type: 'string' }, b: { type: 'string' } },
    options: { virtual: { pair: { fields: ['a', 'b'] } } },
  } as const;
  const s4b = {
    type: 'array',
    prefixItems: [{ type: 'string' }, { type: 'string' }],
  } as const;
  const s4c = {
    type: 'object',
    properties: { a: { type: 'string' } },
  } as const;
  const s5a = {
    type: 'object',
    properties: {
      a: { type: 'number' },
      b: { type: 'number', controls: { derived: '1 / ../a' } },
    },
  } as const;
  const s5b = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      o: {
        type: 'object',
        properties: { a: { type: 'number' }, b: { type: 'number' } },
        allOf: [
          {
            controls: { active: '../on' },
            options: { propertyOrder: ['b', 'a'] },
          },
        ],
      },
    },
  } as const;
  const s5c = {
    type: 'object',
    properties: {
      t: { type: 'number' },
      d: {
        type: 'object',
        options: { terminal: true },
        controls: { derived: '@.mkDate(../t)' },
      },
    },
  } as const;
  const s7 = {
    type: 'object',
    properties: {
      p: {
        type: 'object',
        properties: { x: { type: 'number' }, z: { type: 'string' } },
        allOf: [
          {
            controls: { active: './x === 1' },
            options: { omitEmpty: false },
            properties: { z: { default: 'hi' } },
          },
        ],
      },
    },
  } as const;
  const x7Outside = {
    type: 'object',
    properties: {
      k: { type: 'number' },
      p: {
        type: 'object',
        properties: { z: { type: 'string' } },
        allOf: [
          {
            controls: { active: '../k === 1' },
            options: { omitEmpty: false },
            properties: { z: { default: 'hi' } },
          },
        ],
      },
    },
  } as const;
  const x7Child = {
    type: 'object',
    properties: {
      p: {
        type: 'object',
        properties: {
          x: { type: 'number' },
          z: {
            type: 'string',
            default: 'hi',
            controls: { active: '../x === 1' },
          },
        },
      },
    },
  } as const;
  const mkDate = (time: number) => new Date(time ?? 0);
  return [
    {
      name: 'facts s2a object default and derived {x:1}',
      mount: () => mountForm(s2a, {}),
      steps: [writeAt('/a', { x: 2 }), writeAt('', {})],
    },
    {
      name: 'facts s2a-alt derived reads ../t',
      mount: () => mountForm(s2aAlt, {}),
      steps: [writeAt('/t', 1), writeAt('/a', { x: 2 })],
    },
    {
      name: 'facts s2b y = ../x + 1',
      mount: () => mountForm(s2b, { x: 1 }),
      steps: [writeAt('/x', 5), writeAt('/y', 10), writeAt('/x', 7)],
    },
    {
      name: 'facts s2c branch closes to terminal and reopens',
      mount: () => mountForm(s2c, { on: false, c: { k: 'a' } }),
      steps: [
        writeAt('/on', true),
        writeAt('/on', false),
        [
          '/c/k <- "b" when mounted',
          (root) => root.find('/c/k')?.setValue('b'),
        ],
        writeAt('/on', true),
        writeAt('/c', { k: 'c', q: 1 }),
        writeAt('/on', false),
      ],
    },
    {
      name: 'facts s3a refused cyclic writes b then a',
      mount: () => mountForm(twoObjects, {}),
      steps: [cyclicBatch(['/b', '/a'])],
    },
    {
      name: 'facts s3a refused cyclic writes a then b',
      mount: () => mountForm(twoObjects, {}),
      steps: [cyclicBatch(['/a', '/b'])],
    },
    {
      name: 'facts s3a refused cyclic writes c, a, b',
      mount: () => mountForm(threeObjects, {}),
      steps: [cyclicBatch(['/c', '/a', '/b'])],
    },
    {
      name: 'facts s3b insert at the head of a list',
      mount: () => mountForm(s3b, { list: ['b'] }),
      steps: [
        ['insert(0, "a")', (root) => requireAt(root, '/list').insert!(0, 'a')],
        ['push("c")', (root) => requireAt(root, '/list').push!('c')],
        ['remove(0)', (root) => requireAt(root, '/list').remove!(0)],
        writeAt('/list/0', 'z'),
      ],
    },
    {
      name: 'facts s4a virtual group pair',
      mount: () => mountForm(s4a, { a: 'x', b: 'y' }),
      steps: [
        writeAt('/a', 'z'),
        writeAt('/b', 'w'),
        writeAt('/pair', ['p', 'q']),
      ],
    },
    {
      name: 'facts s4b fixed-prefix tuple loaded empty',
      mount: () => mountForm(s4b, []),
      steps: [writeAt('/1', 'b'), writeAt('/0', 'a'), writeAt('/1', undefined)],
    },
    {
      name: 'facts s4c undeclared keys removed and merged back',
      mount: () => mountForm(s4c, { z: 1, y: 2 }),
      steps: [
        writeAt('', { y: 2 }),
        writeAt('', { z: 1 }, WriteOption.Merge),
        writeAt('/a', 's'),
        writeAt('', { w: 3 }, WriteOption.Merge),
      ],
    },
    {
      name: 'facts s4c undeclared keys reordered by overwrite',
      mount: () => mountForm(s4c, { z: 1, y: 2 }),
      steps: [writeAt('', { y: 2, z: 1 }), writeAt('/a', 's')],
    },
    {
      name: 'facts s5a -0 over 0 with derived 1 / ../a',
      mount: () => mountForm(s5a, { a: 0 }),
      steps: [writeAt('/a', -0), writeAt('/a', 0), writeAt('/a', -0)],
    },
    {
      name: 'facts s5b propertyOrder under a gate',
      mount: () => mountForm(s5b, { on: false, o: { a: 1, b: 2 } }),
      steps: [
        writeAt('/on', true),
        writeAt('/on', false),
        writeAt('/on', true),
        writeAt('/o/a', 5),
      ],
    },
    {
      name: 'facts s5c formula returning a new Date',
      mount: () => mountForm(s5c, { t: 1 }, { mkDate }),
      steps: [writeAt('/t', 5), writeAt('/t', 5), writeAt('/t', 9)],
    },
    {
      name: 'facts s7 parent gate adds omitEmpty false and a default',
      mount: () => mountForm(s7, { p: { x: 0 } }),
      steps: [writeAt('/p/x', 1), writeAt('/p/x', 0), writeAt('/p/x', 1)],
    },
    {
      name: 'facts x7 the same gate hosted outside',
      mount: () => mountForm(x7Outside, { k: 0, p: {} }),
      steps: [writeAt('/k', 1), writeAt('/k', 0), writeAt('/k', 1)],
    },
    {
      name: 'facts x7 the gate on the defaulted child',
      mount: () => mountForm(x7Child, { p: { x: 0 } }),
      steps: [writeAt('/p/x', 1), writeAt('/p/x', 0), writeAt('/p/x', 1)],
    },
  ];
}
