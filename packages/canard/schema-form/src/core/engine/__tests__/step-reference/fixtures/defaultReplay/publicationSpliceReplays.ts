import type { ReplayScene } from './types';

/** Interleaved births, deaths and retained runs under a single input change. */
const interleaved: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      phase: { type: 'boolean' },
      first: { type: 'number' },
      leavingFirst: { type: 'number', controls: { active: '../phase === false' } },
      enteringFirst: { type: 'number', controls: { active: '../phase === true' } },
      middle: { type: 'number' },
      leavingLast: { type: 'number', controls: { active: '../phase === false' } },
      enteringLast: { type: 'number', controls: { active: '../phase === true' } },
      last: { type: 'number' },
    },
  },
  value: {
    phase: false, first: 1, leavingFirst: 2, enteringFirst: 3, middle: 4,
    leavingLast: 5, enteringLast: 6, last: 7,
  },
  operations: [{ kind: 'write', path: '/phase', value: true }],
};

/** Same retained neighbors on the two sides of a withdrawing and returning branch. */
const returned: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      show: { type: 'boolean' },
      before: { type: 'string' },
      group: {
        type: 'object',
        controls: { active: '../show === true', unsetOnInactive: false },
        properties: { left: { type: 'number' }, right: { type: 'number' } },
      },
      after: { type: 'string' },
    },
  },
  value: { show: true, before: 'b', group: { left: 1, right: 2 }, after: 'a' },
  operations: [
    { kind: 'write', path: '/show', value: false },
    { kind: 'write', path: '/show', value: true },
  ],
};

const dormantInterval: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      enabled: { type: 'boolean' },
      before: { type: 'number' },
      dormant: {
        type: 'object',
        controls: { active: '../enabled === true' },
        properties: { child: { type: 'number' } },
      },
      after: { type: 'number' },
    },
  },
  value: { enabled: false, before: 1, after: 2 },
  operations: [{ kind: 'write', path: '/before', value: 3 }],
};

/** Publication-order witnesses over transitions that change the selected lifetime set. */
export const publicationSpliceReplays: readonly (readonly [string, ReplayScene])[] = [
  ['one Solve splices retained runs with births and deaths', interleaved],
  ['publication order after a withdrawal and a return', returned],
  ['positive preorder width with a dormant publication interval', dormantInterval],
];
