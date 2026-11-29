import type { AuthoredSchema } from '../../../../types/jsonSchema';
import type { RequirementEntry } from './types';

/** Stage numbers of the six-stage chain. */
const STAGES: readonly number[] = [1, 2, 3, 4, 5, 6];

/** Key numbers of the 51-hop chain. */
const HOPS = Array.from({ length: 51 }, (_, index) => index + 1);

/** Step numbers of the 200-step chain. */
const STEPS = Array.from({ length: 200 }, (_, index) => index + 1);

/**
 * A stage of the six-stage chain: `t_k` is cleared while its gate flag `g_k` is 0, `d_k` turns 1 once the stage
 * before has its flag and kept `t`, and its `injectTo` sets `g_k`. Stage 1 is driven by the `injectTo` of `a`.
 */
const stageProperties = (stage: number): Record<string, AuthoredSchema> => ({
  [`g${stage}`]: { type: 'number' },
  [`t${stage}`]: {
    type: 'string',
    controls: { unsetValue: `../a === 1 && ../g${stage} === 0` },
  },
  ...(stage === 1
    ? {}
    : {
        [`d${stage}`]: {
          type: 'number',
          controls: {
            derived: `../g${stage - 1} === 1 && ../t${stage - 1} === 'OK' ? 1 : 0`,
            injectTo: (value: unknown) =>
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
    line: 'pass attack P6',
    scene: {
      id: 'requirements/six-stage-chain-of-injects-and-unsets',
      origin:
        'attack on the consistent-pass model P6: six stages where each injectTo sets the flag that keeps the next stage from being cleared',
      schema: {
        type: 'object',
        properties: {
          a: {
            type: 'number',
            controls: {
              injectTo: (value: unknown) => (value === 1 ? { '/g1': 1 } : {}),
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
    line: 'pass attack P12',
    scene: {
      id: 'requirements/fifty-one-hop-chain-of-injects-under-a-derived-sum',
      origin:
        'attack on the consistent-pass model P12: 51 injectTo hops inside one object, each setting the key the next one sits on, read by a derived sum',
      schema: {
        type: 'object',
        properties: {
          a: {
            type: 'number',
            controls: {
              injectTo: (value: unknown) => (value === 1 ? { '/o/k1': 1 } : {}),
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
                        injectTo: (value: unknown) =>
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
      probes: ['thrown', 'budget', 'iterations', 'value /o/k51', 'value /sum'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        thrown: [],
        budget: undefined,
        iterations: undefined,
        'value /o/k51': 1,
        'value /sum': 51,
      },
    },
  },
  {
    // requirement changed by the load definition
    line: 'model audit F2',
    scene: {
      id: 'requirements/self-reading-default-at-the-end-of-a-long-chain',
      origin:
        'audit of the proposal model F2: a default whose gate reads its own field and the end of a 200-step derived chain loaded with alternating values',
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
      expected: { thrown: [], 'value /c200': 0, 'value /x': 'A' },
    },
  },
  {
    line: 'order attack M4',
    scene: {
      id: 'requirements/fifty-one-derived-steps-inside-one-object',
      origin:
        'attack on the dependency-order model M4: 51 derived steps inside one object, authored in reverse, with an unsetValue that reads the first two',
      schema: {
        type: 'object',
        properties: {
          x: { type: 'number' },
          o: {
            type: 'object',
            properties: {
              y: {
                type: 'string',
                controls: { unsetValue: '../c1 === 1 && ../c2 === 0' },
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
      probes: ['thrown', 'value /o/c51', 'value /o/y'],
      modes: ['sequential'],
      state: 'expected',
      expected: { thrown: [], 'value /o/c51': 1, 'value /o/y': 'KEEP' },
    },
  },
];
