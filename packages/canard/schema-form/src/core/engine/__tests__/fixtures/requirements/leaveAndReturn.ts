import type { RequirementEntry } from './types';

/**
 * Family 8 of the settlement requirement sheet: a node that is live at the last commit or enters, leaves and comes
 * back within one settlement. The required readings are those of a settlement that never saw the node leave: a node
 * that enters takes its default, and a node live at the last commit is not entered again (frame invariant S2).
 */
export const leaveAndReturnEntries: readonly RequirementEntry[] = [
  {
    line: 'defaults/returning-child-keeps-its-first-default',
    scene: {
      id: 'requirements/default-of-a-child-that-enters-leaves-and-returns',
      origin:
        'An object enters, leaves while a derived chain is half settled and returns, and its child must keep its default',
      schema: {
        type: 'object',
        properties: {
          k: { type: 'boolean' },
          a: { type: 'number' },
          d1: { type: 'number', controls: { derived: '../a' } },
          d2: { type: 'number', controls: { derived: '../d1' } },
          p: {
            type: 'object',
            controls: {
              active: '../k === true && (../d1 === 0 || ../d2 === 1)',
            },
            properties: { sub: { type: 'string', default: 'SUB' } },
          },
        },
      },
      load: { k: false, a: 0 },
      steps: [{ set: '', value: { k: true, a: 1 }, merge: true }],
      probes: ['value /d2', 'value /p/sub'],
      modes: ['sequential'],
      state: 'expected',
      expected: { 'value /d2': 1, 'value /p/sub': 'SUB' },
    },
  },
  {
    line: 'event-rules/mid-settlement-return-does-not-refire-handler',
    scene: {
      id: 'requirements/live-node-that-leaves-and-returns-in-one-settlement',
      origin:
        'A node live at the last commit leaves while a derived chain is half settled and returns; its inject must not fire and its default must not be given again',
      schema: {
        type: 'object',
        properties: {
          a: { type: 'number' },
          d1: { type: 'number', controls: { derived: '../a' } },
          d2: { type: 'number', controls: { derived: '../d1' } },
          log: { type: 'string' },
          b: {
            type: 'string',
            default: 'DEF',
            controls: {
              active: '../d1 === 0 || ../d2 === 1',
              inject: () => ({ '/log': 'SPURIOUS' }),
            },
          },
        },
      },
      load: { a: 0, b: 'KEEP' },
      steps: [
        { set: '/b', value: undefined },
        { set: '/log', value: 'CLEAN' },
        { note: 'cleared' },
        { set: '/a', value: 1 },
      ],
      probes: ['value /d2', 'value /b', 'value /log'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        'cleared: value /d2': 0,
        'cleared: value /b': undefined,
        'cleared: value /log': 'CLEAN',
        'value /d2': 1,
        'value /b': undefined,
        'value /log': 'CLEAN',
      },
      decided: {
        sequential: {
          'cleared: value /d2': 0,
          'cleared: value /b': undefined,
          'cleared: value /log': 'CLEAN',
          'value /d2': 1,
          'value /b': 'DEF',
          'value /log': 'SPURIOUS',
        },
      },
    },
  },
];
