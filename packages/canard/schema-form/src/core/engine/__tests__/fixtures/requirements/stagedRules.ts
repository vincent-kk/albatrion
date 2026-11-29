import type { RequirementEntry } from './types';

/** Rule order when stages revisit or replace declarations. */
export const stagedRuleEntries: readonly RequirementEntry[] = [
  {
    line: 'derived-order/temporarily-absent-field-keeps-reader-result',
    scene: {
      id: 'requirements/second-evaluation-reads-a-temporarily-absent-field',
      origin:
        'A rule reads a node that leaves and returns in the same settlement',
      schema: {
        type: 'object',
        properties: {
          a: { type: 'number' },
          d1: { type: 'number', controls: { derived: '../a' } },
          d2: { type: 'number', controls: { derived: '../d1' } },
          x: {
            type: 'string',
            controls: { active: '../d1 === 0 || ../d2 === 1' },
          },
          z: {
            type: ['string', 'null'],
            controls: {
              derived: '../a === 1 && ../x === undefined ? null : undefined',
            },
          },
        },
      },
      load: { a: 0, d1: 0, d2: 0, x: 'OK', z: 'KEEP' },
      steps: [{ set: '/a', value: 1 }],
      probes: ['value /x', 'value /z'],
      modes: ['sequential'],
      state: 'expected',
      expected: { 'value /x': 'OK', 'value /z': 'KEEP' },
    },
  },
  {
    line: 'event-rules/first-injection-target-rebinds-second-target',
    scene: {
      id: 'requirements/inject-writes-into-a-node-recreated-by-its-earlier-target',
      origin:
        'The first target of an injectTo selects another declaration for its second target.',
      schema: {
        type: 'object',
        properties: {
          a: {
            type: 'number',
            controls: {
              injectTo: (value: unknown) =>
                value === 1 ? { '/k': 1, '/h/val': 42 } : {},
            },
          },
          k: { type: 'number' },
          h: {
            type: 'object',
            oneOf: [
              {
                controls: { active: '../k === 0' },
                properties: { val: { type: 'string' } },
              },
              {
                controls: { active: '../k === 1' },
                properties: { val: { type: 'number' } },
              },
            ],
          },
        },
      },
      load: { a: 0, k: 0, h: { val: 'old' } },
      steps: [{ set: '/a', value: 1 }],
      probes: ['thrown', 'value /k', 'value /h/val'],
      modes: ['sequential'],
      state: 'known',
      expected: { thrown: [], 'value /k': 1, 'value /h/val': 42 },
      difference:
        'The first write recreates the node addressed by the second write, which is lost.',
      known: {
        sequential: { thrown: [], 'value /k': 1, 'value /h/val': undefined },
      },
    },
  },
  {
    line: 'derived-order/shortened-chain-still-runs-surviving-rule',
    scene: {
      id: 'requirements/dense-stages-when-an-active-chain-shrinks',
      origin:
        'Switching modes removes the initial chain to the surviving derived rule.',
      schema: {
        type: 'object',
        properties: {
          mode: { type: 'string' },
          a: { type: 'number' },
          k: { type: 'number' },
          r1: {
            type: 'number',
            controls: { active: "../mode === 'full'", derived: '../a' },
          },
          r2: {
            type: 'number',
            controls: { active: "../mode === 'full'", derived: '../r1' },
          },
          c: {
            type: 'number',
            controls: { active: "../mode === 'full'", derived: '../r2' },
          },
          t: { type: 'number', controls: { derived: '(../c ?? 0) + ../k' } },
          m: {
            type: 'string',
            controls: {
              active: "../mode === 'mini' && ../t === 0",
              injectTo: () => ({ '/log': 'BAD' }),
            },
          },
          log: { type: 'string' },
        },
      },
      load: { mode: 'full', a: 0, k: 0, m: 'ready', log: 'CLEAN' },
      steps: [{ set: '', value: { mode: 'mini', k: 1 }, merge: true }],
      probes: ['thrown', 'value /t', 'value /log', 'find /m'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        thrown: [],
        'value /t': 1,
        'value /log': 'CLEAN',
        'find /m': false,
      },
    },
  },
  {
    line: 'budget/deferred-rule-stops-recursive-defaults',
    scene: {
      id: 'requirements/deferred-rule-stops-recursive-defaults',
      origin:
        'A later-stage rule ends recursive children introduced by defaults.',
      schema: {
        type: 'object',
        $defs: {
          child: {
            type: 'object',
            properties: {
              flag: { type: 'number', default: 1 },
              child: {
                $ref: '#/$defs/child',
                controls: {
                  active: '../flag === 1 && /stop !== true && /a === 1',
                },
              },
            },
          },
        },
        properties: {
          a: { type: 'number' },
          d1: { type: 'number', controls: { derived: '../a' } },
          stop: { type: 'boolean', controls: { derived: '../d1 === 1' } },
          flag: { type: 'number' },
          child: {
            $ref: '#/$defs/child',
            controls: { active: '../flag === 1 && /stop !== true && /a === 1' },
          },
        },
      },
      load: { a: 0, flag: 1 },
      steps: [{ set: '/a', value: 1 }],
      probes: ['thrown', 'value /stop', 'find /child'],
      modes: ['sequential'],
      state: 'expected',
      expected: { thrown: [], 'value /stop': true, 'find /child': false },
    },
  },
];
