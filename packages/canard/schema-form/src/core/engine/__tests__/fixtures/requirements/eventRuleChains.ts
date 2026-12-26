import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';
import type { RequirementEntry } from './types';

/** Stage numbers of the six-stage chain. */
const STAGES = [1, 2, 3, 4, 5, 6] as const;

/** Key numbers of the 65-hop chain. */
const HOPS = Array.from({ length: 65 }, (_, index) => index + 1);

/** Step numbers of the 200-step chain. */
const STEPS = Array.from({ length: 200 }, (_, index) => index + 1);

/**
 * A stage of the six-stage chain: `t_k` is hidden while its gate flag `g_k` is 0, `d_k` turns 1 once the stage
 * before has its flag and kept `t`, and its `inject` sets `g_k`. Stage 1 is driven by the `inject` of `a`.
 */
const stageProperties = (stage: number): Record<string, AuthoredSchema> => ({
  [`g${stage}`]: { type: 'number' },
  [`t${stage}`]: {
    type: 'string',
    controls: { active: `!(../a === 1 && ../g${stage} === 0)` },
  },
  ...(stage === 1
    ? {}
    : {
        [`d${stage}`]: {
          type: 'number',
          controls: {
            derived: `../g${stage - 1} === 1 && ../t${stage - 1} === 'OK' ? 1 : 0`,
            inject: (value: unknown) =>
              value === 1 ? { [`/g${stage}`]: 1 } : {},
          },
        },
      }),
});

/**
 * Family 12 of the settlement requirement sheet: chains that run through event rules, gates and `derived` values,
 * longer than the passes or rounds a settlement may repeat. Every rule of an acyclic chain acts once on final values,
 * and no budget error is raised (frame invariants S2 and S7).
 */
export const eventRuleChainEntries: readonly RequirementEntry[] = [
  {
    line: 'event-rules/injections-restore-readings-for-six-stages',
    scene: {
      id: 'requirements/six-stage-chain-of-injects-and-unsets',
      origin: 'Each injection restores a reading that the next stage needs',
      schema: {
        type: 'object',
        properties: {
          a: {
            type: 'number',
            controls: {
              inject: (value: unknown) => (value === 1 ? { '/g1': 1 } : {}),
            },
          },
          ...Object.assign({}, ...STAGES.map(stageProperties)),
        },
      },
      load: {
        a: 0,
        ...Object.fromEntries(
          STAGES.flatMap((stage) => [
            [`g${stage}`, 0],
            [`t${stage}`, 'OK'],
          ]),
        ),
      },
      steps: [{ set: '/a', value: 1 }],
      probes: [
        'thrown',
        ...STAGES.flatMap((stage) => [`value /g${stage}`, `value /t${stage}`]),
      ],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        thrown: [],
        ...Object.fromEntries(
          STAGES.flatMap((stage) => [
            [`value /g${stage}`, 1],
            [`value /t${stage}`, 'OK'],
          ]),
        ),
      },
    },
  },
  {
    line: 'event-rules/sixty-five-injection-hops-feed-derived-sum',
    scene: {
      id: 'requirements/sixty-five-hop-chain-of-injects-under-a-derived-sum',
      origin:
        'Sixty-five inject hops inside one object, each setting the key the next one sits on, read by a derived sum',
      schema: {
        type: 'object',
        properties: {
          a: {
            type: 'number',
            controls: {
              inject: (value: unknown) => (value === 1 ? { '/o/k1': 1 } : {}),
            },
          },
          o: {
            type: 'object',
            properties: Object.fromEntries(
              HOPS.map((hop) => [
                `k${hop}`,
                hop === HOPS.length
                  ? { type: 'number' }
                  : {
                      type: 'number',
                      controls: {
                        inject: (value: unknown) =>
                          value === 1 ? { [`/o/k${hop + 1}`]: 1 } : {},
                      },
                    },
              ]),
            ),
          },
          sum: {
            type: 'number',
            controls: {
              derived: HOPS.map((hop) => `../o/k${hop}`).join(' + '),
            },
          },
        },
      },
      load: {
        a: 0,
        o: Object.fromEntries(HOPS.map((hop) => [`k${hop}`, 0])),
      },
      steps: [{ set: '/a', value: 1 }],
      probes: ['thrown', 'budget', 'iterations', 'value /o/k65', 'value /sum'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        thrown: [],
        budget: undefined,
        iterations: undefined,
        'value /o/k65': 1,
        'value /sum': 65,
      },
    },
  },
  {
    line: 'defaults/self-reading-default-uses-long-chain-result',
    scene: {
      id: 'requirements/self-reading-default-at-the-end-of-a-long-chain',
      origin:
        'A default whose gate reads its own field and the end of a 200-step derived chain loaded with alternating values',
      schema: {
        type: 'object',
        properties: {
          a: { type: 'number' },
          ...Object.fromEntries(
            STEPS.map((step) => [
              `c${step}`,
              {
                type: 'number',
                controls: {
                  derived: step === 1 ? '../a' : `../c${step - 1}`,
                },
              },
            ]),
          ),
          x: { type: 'string' },
        },
        allOf: [
          {
            controls: { active: './x === undefined && ./c200 === 0' },
            properties: { x: { default: 'A' } },
          },
          {
            controls: { active: './x === undefined && ./c200 === 1' },
            properties: { x: { default: 'B' } },
          },
        ],
      },
      load: {
        a: 0,
        ...Object.fromEntries(
          STEPS.map((step) => [`c${step}`, (step + 1) % 2]),
        ),
      },
      steps: [],
      probes: ['thrown', 'value /c200', 'value /x'],
      modes: ['sequential'],
      state: 'expected',
      expected: { thrown: [], 'value /c200': 1, 'value /x': 'B' },
    },
  },
  {
    line: 'derived-order/reverse-written-chain-keeps-clear-inactive',
    scene: {
      id: 'requirements/sixty-five-derived-steps-inside-one-object',
      origin:
        'Sixty-five derived steps inside one object, authored in reverse, with a conditional clear that reads the first two',
      schema: {
        type: 'object',
        properties: {
          x: { type: 'number' },
          o: {
            type: 'object',
            properties: {
              y: {
                type: ['string', 'null'],
                controls: {
                  derived: '../c1 === 1 && ../c2 === 0 ? null : undefined',
                },
              },
              ...Object.fromEntries(
                [...HOPS].reverse().map((hop) => [
                  `c${hop}`,
                  {
                    type: 'number',
                    controls: {
                      derived: hop === 1 ? '../../x' : `../c${hop - 1}`,
                    },
                  },
                ]),
              ),
            },
          },
        },
      },
      load: { x: 0, o: { y: 'KEEP' } },
      steps: [{ set: '/x', value: 1 }],
      probes: ['thrown', 'value /o/c65', 'value /o/y'],
      modes: ['sequential'],
      state: 'expected',
      expected: { thrown: [], 'value /o/c65': 1, 'value /o/y': 'KEEP' },
      decided: {
        sequential: { thrown: [], 'value /o/c65': 1, 'value /o/y': null },
      },
    },
  },
];
