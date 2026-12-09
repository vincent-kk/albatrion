import { sourceEngine } from '../../../scale-table/fixtures/sourceEngine';
import { catchingThrow } from '../claims/createFailureScenes';
import { mountForm } from '../corpus/mountForm';
import type { CorpusRoot, CorpusScene, CorpusStep } from '../corpus/types';
import { requireAt, writeAt } from '../corpus/writeAt';
import { createFlagContext } from './flagCallLog';

/** A flag reading scene: the corpus scene and the pointers whose output each layout records. */
export interface FlagReadingScene extends CorpusScene {
  /** Pointers read from every layout's projection root (scene X5). */
  readonly layoutPaths?: readonly string[];
}

/** A step that runs one array method on the list at `path`. */
const atList = (
  path: string,
  label: string,
  run: (list: CorpusRoot) => void,
): CorpusStep => [`${path} ${label}`, (root) => run(requireAt(root, path))];

/** A context change that keeps the probe functions and sets `v`. */
const setV = (v: unknown): CorpusStep => [
  `context v ${JSON.stringify(v)}`,
  (root) => sourceEngine.setContext!(root, createFlagContext({ v })),
];

/** Mount with the probe context. */
const mount = (schema: object, value: unknown, extra?: Record<string, unknown>) =>
  mountForm(schema, value, createFlagContext(extra));

/** A flag host `h` reading `read`, and its twin gate `t` reading `twin` (the same address). */
const flagPair = (read: string, twin = read) => ({
  h: { type: 'string', controls: { visible: `@.f(${read})` } },
  t: { type: 'string', controls: { active: `@.t(${twin})` } },
});

/**
 * Scene X1's eight forms: each has a flag `h` and a twin gate `t` beside it reading the same
 * address, and steps that change what the flag reads.
 * @returns The forms by key
 */
const createTwinScenes = (): Record<string, FlagReadingScene> => ({
  'X1 gated sibling': {
    name: 'X1 gated sibling',
    mount: () =>
      mount(
        {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            g: { type: 'number', controls: { active: '../on' } },
            ...flagPair('../g'),
          },
        },
        { on: true, g: 1 },
      ),
    steps: [writeAt('/g', 2), writeAt('/on', false), writeAt('/on', true)],
  },
  'X1 not live sibling': {
    name: 'X1 not live sibling',
    mount: () =>
      mount(
        {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            g: { type: 'number', controls: { active: '../on' } },
            ...flagPair('../g'),
          },
        },
        { on: false, g: 1 },
      ),
    steps: [writeAt('/on', true), writeAt('/g', 3), writeAt('/on', false)],
  },
  'X1 virtual group': {
    name: 'X1 virtual group',
    mount: () =>
      mount(
        {
          type: 'object',
          properties: {
            a: { type: 'string' },
            b: { type: 'string' },
            ...flagPair('../pair'),
          },
          options: { virtual: { pair: { fields: ['a', 'b'] } } },
        },
        { a: 'x', b: 'y' },
      ),
    steps: [writeAt('/a', 'z'), writeAt('/b', ''), writeAt('/a', undefined)],
  },
  'X1 trimmed array tail': {
    name: 'X1 trimmed array tail',
    mount: () =>
      mount(
        {
          type: 'object',
          properties: {
            list: {
              type: 'array',
              items: { type: ['string', 'null'] },
              options: { omitTrailingEmpty: true },
            },
            ...flagPair('../list/2'),
          },
        },
        { list: ['a', 'b', 'c'] },
      ),
    steps: [
      writeAt('/list/2', null),
      writeAt('/list/1', null),
      writeAt('/list/2', 'c'),
    ],
  },
  'X1 item by index after a front insert': {
    name: 'X1 item by index after a front insert',
    mount: () =>
      mount(
        {
          type: 'object',
          properties: {
            list: { type: 'array', items: { type: 'string' } },
            ...flagPair('../list/0'),
          },
        },
        { list: ['a', 'b'] },
      ),
    steps: [
      atList('/list', 'insert(0, "z")', (list) => list.insert!(0, 'z')),
      atList('/list', 'remove(0)', (list) => list.remove!(0)),
    ],
  },
  'X1 host itself under a derived': {
    name: 'X1 host itself under a derived',
    mount: () =>
      mount(
        {
          type: 'object',
          properties: {
            a: { type: 'number' },
            h: {
              type: 'number',
              controls: { derived: '../a > 0 ? ../a : null', visible: '@.f(../h)' },
            },
            t: { type: 'string', controls: { active: '@.t(../h)' } },
          },
        },
        { a: 1 },
      ),
    steps: [writeAt('/a', 2), writeAt('/a', 0), writeAt('/a', 3)],
  },
  'X1 object whose child a later gate removes': {
    name: 'X1 object whose child a later gate removes',
    mount: () =>
      mount(
        {
          type: 'object',
          properties: {
            o: {
              type: 'object',
              properties: {
                x: { type: 'string', controls: { active: '../../on' } },
                y: { type: 'string' },
              },
            },
            ...flagPair('../o'),
            on: { type: 'boolean' },
          },
        },
        { o: { x: 'x', y: 'y' }, on: true },
      ),
    steps: [writeAt('/on', false), writeAt('/on', true)],
  },
  'X1 context': {
    name: 'X1 context',
    mount: () =>
      mount(
        {
          type: 'object',
          properties: { u: { type: 'string' }, ...flagPair('@.v') },
        },
        { u: 'u' },
        { v: 1 },
      ),
    steps: [setV(2), setV(2), writeAt('/u', 'w'), setV(undefined)],
  },
});

/**
 * Scene X2's forms: a flag whose host or selection changes liveness.
 * @returns The forms by key
 */
const createLivenessScenes = (): Record<string, FlagReadingScene> => ({
  'X2 flag inside a gated allOf of its own field': {
    name: 'X2 flag inside a gated allOf of its own field',
    mount: () =>
      mount(
        {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            k: { type: 'string' },
            h: {
              type: 'string',
              allOf: [{ controls: { active: '../on', visible: '@.f(../k)' } }],
            },
          },
        },
        { on: false, k: 'k', h: 'h' },
      ),
    steps: [writeAt('/on', true), writeAt('/k', 'j'), writeAt('/on', false)],
  },
  'X2 flag inside a gated allOf of the parent': {
    name: 'X2 flag inside a gated allOf of the parent',
    mount: () =>
      mount(
        {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            k: { type: 'string' },
            h: { type: 'string' },
          },
          allOf: [
            {
              if: { properties: { on: { const: true } } },
              then: {
                properties: {
                  h: { controls: { visible: '@.f(../k)' } },
                },
              },
            },
          ],
        },
        { on: false, k: 'k', h: 'h' },
      ),
    steps: [writeAt('/on', true), writeAt('/k', ''), writeAt('/on', false)],
  },
  'X2 parent replaced by a scalar': {
    name: 'X2 parent replaced by a scalar',
    mount: () =>
      mount(
        {
          type: 'object',
          properties: {
            p: {
              type: ['object', 'string'],
              properties: {
                c: { type: 'string', controls: { visible: '@.f(../c)' } },
              },
            },
          },
        },
        { p: { c: 'c' } },
      ),
    steps: [writeAt('/p', 'scalar'), writeAt('/p', { c: 'd' })],
  },
  'X2 array item added': {
    name: 'X2 array item added',
    mount: () =>
      mount(
        {
          type: 'object',
          properties: {
            n: { type: 'string' },
            list: {
              type: 'array',
              items: { type: 'string', controls: { visible: '@.f(../../n)' } },
            },
          },
        },
        { n: 'n', list: ['a'] },
      ),
    steps: [
      atList('/list', 'push("b")', (list) => list.push!('b')),
      atList('/list', 'remove(0)', (list) => list.remove!(0)),
    ],
  },
});

/**
 * Scenes X4 to X7 and F6, one form each.
 * @returns The forms by key
 */
const createSingleScenes = (): Record<string, FlagReadingScene> => ({
  'X4 blocked': {
    name: 'X4 blocked',
    mount: () =>
      mount(
        {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            u: { type: 'string' },
            x: { type: 'number', controls: { derived: '../on ? (../y ?? 0) + 1 : 0' } },
            y: { type: 'number', controls: { derived: '../on ? (../x ?? 0) + 1 : 0' } },
            h: { type: 'string', controls: { visible: '@.lt(../x)' } },
          },
        },
        { on: false, u: '' },
      ),
    steps: [
      catchingThrow(writeAt('/on', true)),
      catchingThrow(writeAt('/u', 'a')),
      catchingThrow(writeAt('/on', false)),
    ],
  },
  'X5 several layouts': {
    name: 'X5 several layouts',
    mount: () =>
      mount(
        {
          type: 'object',
          properties: {
            n: { type: 'number' },
            list: {
              type: 'array',
              items: { type: 'number' },
              controls: { derived: '../n > 0 ? [1, 2, 3] : []' },
            },
            h: { type: 'string', controls: { visible: '@.f(../list/2)' } },
          },
        },
        { n: 0 },
      ),
    steps: [writeAt('/n', 1), writeAt('/n', 0)],
    layoutPaths: ['/n', '/list', '/list/2'],
  },
  'X6 retry across Solves': {
    name: 'X6 retry across Solves',
    mount: () =>
      mount(
        {
          type: 'object',
          properties: {
            a: {
              type: 'string',
              controls: { injectTo: (value: unknown) => ({ '../b': value }) },
            },
            b: { type: 'string' },
            u: { type: 'string' },
            h: { type: 'string', controls: { visible: '@.boom(../a)' } },
          },
        },
        { a: '', u: '' },
      ),
    steps: [
      catchingThrow(writeAt('/a', 'x')),
      catchingThrow(writeAt('/u', 'y')),
      catchingThrow(writeAt('/a', 'ok')),
    ],
  },
  'X7 order': {
    name: 'X7 order',
    mount: () =>
      mount(
        {
          type: 'object',
          properties: {
            a: { type: 'string', controls: { visible: '@.k(1)' } },
            m: { type: 'string', controls: { visible: '@.k(2)' } },
            z: { type: 'string' },
          },
          controls: {
            fields: [{ targets: ['z'], controls: { visible: '@.k(0)' } }],
          },
        },
        { a: 'a', m: 'm', z: 'z' },
      ),
    steps: [],
  },
  'F6 replaced item': {
    name: 'F6 replaced item',
    mount: () =>
      mount(
        {
          type: 'object',
          properties: {
            u: { type: 'string' },
            list: {
              type: 'array',
              items: {
                type: 'object',
                properties: { v: { type: 'string' } },
                controls: { visible: '@.f(./v)' },
              },
            },
          },
        },
        { u: '', list: [{ v: 'a' }] },
      ),
    steps: [
      [
        '/list remove(0) and insert(0, {"v":"a"}) in one batch',
        (root) =>
          root.batch!(() => {
            const list = requireAt(root, '/list');
            list.remove!(0);
            list.insert!(0, { v: 'a' });
          }),
      ],
      writeAt('/list', [{ v: 'a' }]),
      writeAt('/u', 'w'),
    ],
  },
});

/**
 * Every flag reading scene of design-flags-as-readers section 6, by key.
 * @returns X1 to X7 and F6
 */
export function createFlagReadingScenes(): Record<string, FlagReadingScene> {
  return {
    ...createTwinScenes(),
    ...createLivenessScenes(),
    ...createSingleScenes(),
  };
}
