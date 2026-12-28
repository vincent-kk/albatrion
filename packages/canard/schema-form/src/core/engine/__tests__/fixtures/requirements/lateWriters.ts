import { ABSENT } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';

import type { RequirementEntry } from './types';

/**
 * Family 6 of the settlement requirement sheet: a writer that acts late in a settlement (a fill, the `inject` of a
 * node that appears, a gate that withdraws an ancestor) or a cycle that runs through effects. The required readings
 * are the ones an evaluation that keeps no effect of an intermediate state gives (frame invariants S2, S3, S5 and
 * S8). How often an `inject` handler is called is not required, so no scene reads the handler calls.
 */
export const lateWriterEntries: readonly RequirementEntry[] = [
  {
    line: 'defaults/withdrawing-ancestor-prevents-child-fill',
    scene: {
      id: 'requirements/fill-of-a-node-an-ancestor-withdraws',
      origin:
        'A node that appears on a write that also withdraws its ancestor must take no default and keep no reader alive',
      schema: {
        type: 'object',
        properties: {
          k: { type: 'boolean' },
          z: { type: 'boolean' },
          h: {
            type: 'object',
            controls: { active: '../z !== true' },
            properties: {
              p: {
                type: 'string',
                default: 'ghost',
                controls: { active: '../../k === true' },
              },
            },
          },
          u: { type: 'string', controls: { active: "../h/p === 'ghost'" } },
        },
      },
      load: { k: false, z: false },
      steps: [{ set: '', value: { k: true, z: true }, merge: true }],
      probes: [
        'value /h/p',
        'inactive /h',
        'inactive /h/p',
        'find /u',
        'output',
      ],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        'value /h/p': ABSENT,
        'inactive /h': [],
        'inactive /h/p': [],
        'find /u': false,
        output: { k: true, z: true },
      },
    },
  },
  {
    line: 'gates/appearing-injection-keeps-alarm-absent',
    scene: {
      id: 'requirements/gate-reads-a-target-an-appearing-inject-writes',
      origin:
        'A gate reads a field that the inject of a node appearing on the same write replaces',
      schema: {
        type: 'object',
        properties: {
          x: { type: 'number' },
          k: { type: 'boolean' },
          t: { type: 'string' },
          s: {
            type: 'string',
            default: 'pushed',
            controls: {
              active: '../k === true',
              inject: (value: unknown) => ({ '../t': value }),
            },
          },
          alarm: {
            type: 'string',
            default: 'FIRED',
            controls: { active: "../x === 1 && ../t === 'init'" },
          },
        },
      },
      load: { x: 0, k: false, t: 'init' },
      steps: [{ set: '', value: { x: 1, k: true }, merge: true }],
      probes: ['value /t', 'find /alarm', 'inactive /alarm', 'output'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        'value /t': 'pushed',
        'find /alarm': false,
        'inactive /alarm': [],
        output: { x: 1, k: true, t: 'pushed', s: 'pushed' },
      },
      decided: {
        sequential: {
          'value /t': 'pushed',
          'find /alarm': false,
          'inactive /alarm': ['FIRED'],
          output: { x: 1, k: true, t: 'pushed', s: 'pushed' },
        },
      },
    },
  },
  {
    line: 'derived-order/late-injection-recalculates-edited-target',
    scene: {
      id: 'requirements/edited-derived-target-before-an-appearing-inject',
      origin:
        'A caller write changes a formula and a conditional clear before a newly attached injection restores their dependency',
      schema: {
        type: 'object',
        properties: {
          k: { type: 'boolean' },
          m: { type: 'string' },
          t: { type: 'string', controls: { derived: '../m' } },
          y: {
            type: ['string', 'null'],
            controls: { derived: "../m === 'mid' ? null : undefined" },
          },
          s: {
            type: 'string',
            default: 'x',
            controls: {
              active: '../k === true',
              inject: (value: unknown) => ({ '../m': value }),
            },
          },
        },
      },
      load: { k: false, m: 'x', y: 'Y' },
      steps: [
        { set: '/t', value: '99' },
        { note: 'edited' },
        { set: '', value: { m: 'mid', k: true }, merge: true },
      ],
      probes: ['value /m', 'value /t', 'refresh /t', 'value /y'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        'edited: value /m': 'x',
        'edited: value /t': '99',
        'edited: refresh /t': true,
        'edited: value /y': 'Y',
        'value /m': 'x',
        'value /t': 'x',
        'refresh /t': true,
        'value /y': null,
      },
    },
  },
];
