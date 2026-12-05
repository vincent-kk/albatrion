import { createWaitReplay } from './createWaitReplay';
import { producerReplays } from './extendedDefaultReplays';
import type { ReplayScene } from './types';

/** The context-only change reaches a visible reader beside two distinct handlers. */
const contextReader: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      kept: {
        type: 'object',
        properties: {
          visible: { type: 'number', default: 1, controls: { visible: '@.role' } },
          sibling: {
            type: 'number', default: 1,
            controls: { injectTo: () => undefined, resetInteraction: true },
          },
          other: {
            type: 'number', default: 1,
            controls: { injectTo: () => ({ '/outside': 1 }) },
          },
        },
      },
      outside: { type: 'number' },
    },
  },
  value: { kept: {} },
  operations: [
    { kind: 'context', value: { role: true } },
    { kind: 'context', value: { role: false } },
  ],
};

/** A parent reads every child while each child reads its enclosing path. */
const twoHubs: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      box: {
        type: 'object',
        default: {},
        options: { omitEmpty: false },
        controls: { active: './a !== 2 && ./b !== 2 && ./c !== 2' },
        properties: {
          a: { type: 'number', default: 1, controls: { active: '../ !== undefined' } },
          b: { type: 'number', default: 1, controls: { active: '../ !== undefined' } },
          c: { type: 'number', default: 1, controls: { active: '../ !== undefined' } },
        },
      },
    },
  },
  value: {},
};

/** A recursive array has one source level for each supplied position. */
type RecursiveArray = RecursiveArray[];

/** Supply the first recursive depth the engine refuses. */
const refusedDepth: ReplayScene = {
  schema: {
    $ref: '#/$defs/list',
    $defs: { list: { type: 'array', items: { $ref: '#/$defs/list' } } },
  },
  value: Array.from({ length: 513 }).reduce<RecursiveArray>((node) => [node], []),
};

/** Return to the first union arm in the same mount. */
const roundTrip: ReplayScene = {
  ...producerReplays.alternative,
  operations: [
    { kind: 'write', path: '/kind', value: 'b' },
    { kind: 'write', path: '/kind', value: 'a' },
  ],
};

/** A held terminal payload becomes a branch source, then closes again. */
const opening: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      closed: { type: 'boolean' },
      box: {
        type: 'object',
        properties: { child: { type: 'number', default: 1 } },
      },
    },
    allOf: [{
      controls: { active: './closed === true' },
      properties: { box: { options: { terminal: true } } },
    }],
  },
  value: { closed: true, box: {} },
  operations: [
    { kind: 'write', path: '/closed', value: false },
    { kind: 'write', path: '/closed', value: true },
  ],
};

/** A strategy transition changes a remote flag's read without editing the flagged field. */
const openingFlag: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      closed: { type: 'boolean' },
      box: { type: 'object', properties: { child: { type: 'number', default: 1 } } },
      separate: {
        type: 'object',
        properties: { witness: { type: 'string', controls: { visible: '../../box/child === 1' } } },
      },
    },
    allOf: [{
      controls: { active: './closed === true' },
      properties: { box: { options: { terminal: true } } },
    }],
  },
  value: { closed: true, box: {}, separate: { witness: 'kept' } },
  operations: [
    { kind: 'write', path: '/closed', value: false },
    { kind: 'write', path: '/closed', value: true },
  ],
};

/** Forms for the corrected contract, including both endpoint graphs of each edit. */
export const contractDefaultReplays = {
  contextReader: [contextReader],
  twoHubs: [twoHubs],
  insertReciprocal: [
    createWaitReplay([['X', 'A', 'B'], ['A', 'B'], ['B']]),
    createWaitReplay([['X', 'A', 'B'], ['A', 'B'], ['B', 'A']]),
  ],
  insertLatentReciprocal: [
    createWaitReplay([['X', 'B'], ['A', 'B'], ['B']], ['B']),
    createWaitReplay([['X', 'B'], ['A', 'B'], ['B', 'A']], ['B']),
  ],
  deleteReciprocal: [
    createWaitReplay([['X', 'A', 'B'], ['A', 'B'], ['B', 'A']]),
    createWaitReplay([['X', 'A', 'B'], ['A', 'B'], ['B']]),
  ],
  refusedDepth: [refusedDepth],
  roundTrip: [roundTrip],
  opening: [opening],
  openingFlag: [openingFlag],
  peelDirectedCycle: [
    createWaitReplay([['v', 'a'], ['b', 'c'], ['c', 'v'], ['a', 'b']]),
    createWaitReplay([['b', 'c'], ['c'], ['a', 'b']]),
  ],
  alternateRing: [
    createWaitReplay([
      ['a', 'g', 'b'], ['g', 'f', 'a'], ['b', 'a', 'c'], ['f', 'e', 'g'],
      ['c', 'b', 'd'], ['e', 'd', 'f'], ['d', 'c', 'e'],
    ]),
  ],
  splitStar: [
    createWaitReplay([['hub', 'a', 'b', 'c'], ['a', 'hub'], ['b', 'hub'], ['c', 'hub']]),
    createWaitReplay([['a'], ['b'], ['c']]),
  ],
};
