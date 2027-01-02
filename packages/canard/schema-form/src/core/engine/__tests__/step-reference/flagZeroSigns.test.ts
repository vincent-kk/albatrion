import { describe, expect, it } from 'vitest';

import { step } from './step';
import type { FormContext, Operation, Result, Schema, State } from './types';

/** Context of every scene: `neg` holds when the object's `k` is a negative zero or below zero. */
const CONTEXT: FormContext = { neg: (value: { k: number }) => 1 / value.k < 0 };

/** One scene: a derived zero whose sign a flag reads, and the gate on the same expression where present. */
interface ZeroSignScene {
  /** Unique name used in test titles. */
  readonly name: string;
  /** Authored form. */
  readonly schema: Schema;
  /** Load data: the source fields alone. */
  readonly value: Readonly<Record<string, unknown>>;
  /** Pointer of the field whose gate carries the flag's expression, when the scene has one. */
  readonly gate?: string;
}

/** `t` and the derived `d`, a flag on `f` and, with `gate`, `g` gated by the same expression. */
const numberScene = (
  name: string,
  derived: string,
  gate?: boolean,
): ZeroSignScene => ({
  name,
  schema: {
    type: 'object',
    properties: {
      t: { type: 'number' },
      d: { type: 'number', controls: { derived } },
      f: { type: 'string', controls: { visible: '1 / ../d < 0' } },
      ...(gate && {
        g: { type: 'string', controls: { active: '1 / ../d < 0' } },
      }),
    },
  } as Schema,
  value: gate ? { t: 1, g: 'x' } : { t: 1 },
  ...(gate && { gate: '/g' }),
});

/** Scenes of a derived zero whose sign changes, read by a flag and by a gate on the same expression. */
const SCENES: readonly ZeroSignScene[] = [
  numberScene('Z1 a derived -0 turning to +0', '../t < 2 ? -0 : 0'),
  numberScene('Z2 a derived +0 turning to -0', '../t < 2 ? 0 : -0'),
  numberScene('Z5 Z1 with a gate on the same expression', '../t < 2 ? -0 : 0', true),
  {
    name: 'Z8 a zero inside a derived object',
    schema: {
      type: 'object',
      properties: {
        t: { type: 'number' },
        o: {
          type: 'object',
          properties: { k: { type: 'number' } },
          controls: { derived: '({ "k": ../t < 2 ? -0 : 0 })' },
        },
        f: { type: 'string', controls: { visible: '@.neg(../o)' } },
        g: { type: 'string', controls: { active: '@.neg(../o)' } },
      },
    } as Schema,
    value: { t: 1, g: 'x' },
    gate: '/g',
  },
];

/** Writes of `/t` after the load, in order. */
const WRITES = [2, 1, 3];

/** What one step shows: the flag of `f`, the gate's liveness, and the flag of a fresh load of its sources. */
interface ZeroSignStep {
  readonly visible: boolean | undefined;
  readonly live?: boolean;
  readonly fresh: boolean | undefined;
}

/**
 * Load a scene, write `/t` in turn, and load the sources of every step fresh.
 * @param scene - Scene to play.
 * @returns One step for the load and one per write.
 */
const play = (scene: ZeroSignScene): ZeroSignStep[] => {
  const sources: Record<string, unknown> = { ...scene.value };
  let state: State | undefined;
  const operations: Operation[] = [
    { kind: 'load', value: { ...sources }, context: CONTEXT } as Operation,
    ...WRITES.map((value) => ({ path: '/t', value }) as Operation),
  ];
  return operations.map((operation, ordinal) => {
    if (ordinal > 0) sources.t = WRITES[ordinal - 1];
    const result: Result = step(scene.schema, state, operation);
    state = result.state;
    const fresh = step(scene.schema, undefined, {
      kind: 'load',
      value: { ...sources },
      context: CONTEXT,
    } as Operation);
    return {
      visible: result.readings.get('/f')?.flags?.visible,
      ...(scene.gate && { live: result.readings.get(scene.gate)?.isLive }),
      fresh: fresh.readings.get('/f')?.flags?.visible,
    };
  });
};

describe('a flag tells the signs of zero apart like a gate (MODEL.md, the agreement of a decision)', () => {
  for (const scene of SCENES)
    it(`${scene.name}: the flag equals a fresh load at every step, and the gate on the same expression`, () => {
      const steps = play(scene);
      expect(steps.map(({ visible }) => visible)).toEqual(
        steps.map(({ fresh }) => fresh),
      );
      if (scene.gate)
        expect(steps.map(({ visible }) => visible)).toEqual(
          steps.map(({ live }) => live),
        );
    });

  it('the scenes turn the flag: the fresh loads alternate between shown and hidden', () => {
    expect(play(SCENES[0]).map(({ fresh }) => fresh)).toEqual([
      true,
      false,
      true,
      false,
    ]);
    expect(play(SCENES[1]).map(({ fresh }) => fresh)).toEqual([
      false,
      true,
      false,
      true,
    ]);
    expect(play(SCENES[3]).map(({ fresh }) => fresh)).toEqual([
      true,
      false,
      true,
      false,
    ]);
  });
});
