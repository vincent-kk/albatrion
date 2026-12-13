import { createFlagScene } from './createFlagScene';
import { mountForm } from './mountForm';
import type { CorpusScene } from './types';
import { requireAt, writeAt } from './writeAt';

/**
 * The scenes design 3 section 4 adds to corpus K, named by the numbered scene that adds them,
 * plus one inject scene so that the inject order of scene 2 is not judged on an empty list.
 * @param flagLog - Receives the probe arguments of scene 5's form
 * @returns The added scenes in scene order
 */
export function createAddedScenes(flagLog: unknown[]): CorpusScene[] {
  const derivedObject = {
    type: 'object',
    properties: {
      src: { type: 'number' },
      obj: {
        type: 'object',
        properties: {
          a: { type: 'number' },
          b: { type: 'number' },
          c: { type: 'number' },
        },
        controls: {
          derived: '({ a: ../src + 0, b: ../src + 1, c: ../src + 2 })',
        },
      },
    },
  } as const;
  const requiredGate = {
    type: 'object',
    properties: {
      p: {
        type: 'object',
        properties: { k: { type: 'number' }, x: { type: 'string' } },
        allOf: [{ controls: { active: './k === 1' }, required: ['x'] }],
      },
    },
  } as const;
  const gatedMiddle = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      o: {
        type: 'object',
        properties: {
          a: { type: 'number' },
          b: { type: 'number', controls: { active: '../../on' } },
          c: { type: 'number' },
        },
      },
    },
  } as const;
  const numericNames = {
    type: 'object',
    properties: { '10': { type: 'string' }, '2': { type: 'string' } },
  } as const;
  const list = {
    type: 'object',
    properties: { list: { type: 'array', items: { type: 'number' } } },
  } as const;
  const injects = {
    type: 'object',
    properties: {
      z: {
        type: 'number',
        controls: { injectTo: (value: unknown) => ({ '../copyZ': value }) },
      },
      a: {
        type: 'number',
        controls: { injectTo: (value: unknown) => ({ '../copyA': value }) },
      },
      copyZ: { type: 'number' },
      copyA: { type: 'number' },
    },
  } as const;
  const smallReset = {
    type: 'object',
    properties: {
      scope: {
        type: 'object',
        properties: { x: { type: 'number' }, y: { type: 'number' } },
      },
      other: { type: 'number' },
    },
  } as const;
  const batchPair = {
    type: 'object',
    properties: {
      a: { type: 'number' },
      b: { type: 'number' },
      sum: {
        type: 'number',
        controls: { derived: '(../a ?? 0) + (../b ?? 0)' },
      },
    },
  } as const;
  const tuple = {
    type: 'array',
    prefixItems: [{ type: 'string' }, { type: 'string' }],
  } as const;
  const trailing = {
    type: 'object',
    properties: {
      list: {
        type: 'array',
        items: { type: ['string', 'null'] },
        options: { omitTrailingEmpty: true },
      },
    },
  } as const;
  const pair = {
    type: 'object',
    properties: { a: { type: 'string' }, b: { type: 'string' } },
    options: { virtual: { pair: { fields: ['a', 'b'] } } },
  } as const;
  return [
    {
      name: 'scene 1 derived object over three children',
      mount: () => mountForm(derivedObject, { src: 1 }),
      steps: [writeAt('/src', 5), writeAt('/src', 6)],
    },
    {
      name: 'scene 1 gate adds required x to its host',
      mount: () => mountForm(requiredGate, { p: { k: 0, x: 'v' } }),
      steps: [writeAt('/p/k', 1), writeAt('/p/k', 0)],
    },
    {
      name: 'scene 2 middle property gated off and on',
      mount: () =>
        mountForm(gatedMiddle, { on: true, o: { a: 1, b: 2, c: 3 } }),
      steps: [writeAt('/on', false), writeAt('/on', true)],
    },
    {
      name: "scene 2 properties named '10' and '2'",
      mount: () => mountForm(numericNames, { '10': 'ten', '2': 'two' }),
      steps: [writeAt('/2', 'deux'), writeAt('/10', 'dix')],
    },
    {
      name: 'scene 2 list after insert(0)',
      mount: () => mountForm(list, { list: [1, 2, 3] }),
      steps: [
        ['insert(0, 0)', (root) => requireAt(root, '/list').insert!(0, 0)],
        writeAt('/list/2', 9),
      ],
    },
    {
      name: 'scene 2 two injects authored z before a',
      mount: () => mountForm(injects, { z: 1, a: 2 }),
      steps: [writeAt('/a', 3), writeAt('/z', 4)],
    },
    {
      name: 'scene 3 subtree reset',
      mount: () => mountForm(smallReset, { scope: { x: 1, y: 2 }, other: 0 }),
      steps: [
        writeAt('/scope', { x: 5 }),
        [
          '/scope resetSubtree()',
          (root) => requireAt(root, '/scope').resetSubtree!(),
        ],
        writeAt('/other', 1),
      ],
    },
    {
      name: 'scene 3 batch of two writes',
      mount: () => mountForm(batchPair, { a: 1, b: 2 }),
      steps: [
        [
          'batch /a <- 3, /b <- 4',
          (root) =>
            root.batch!(() => {
              requireAt(root, '/a').setValue(3);
              requireAt(root, '/b').setValue(4);
            }),
        ],
      ],
    },
    {
      name: 'scene 4 tuple loaded empty, /1 written',
      mount: () => mountForm(tuple, []),
      steps: [writeAt('/1', 'b')],
    },
    {
      name: 'scene 4 eight nullable items with omitTrailingEmpty',
      mount: () =>
        mountForm(trailing, { list: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] }),
      steps: [writeAt('/list/7', null), writeAt('/list/3', null)],
    },
    {
      name: 'scene 4 virtual pair over a and b',
      mount: () => mountForm(pair, { a: 'x', b: 'y' }),
      steps: [writeAt('/a', ''), writeAt('/a', undefined)],
    },
    createFlagScene(flagLog),
  ];
}
