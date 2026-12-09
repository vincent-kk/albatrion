// Scenes of a derived zero whose sign changes, read by a flag and by a gate on the same expression,
// against the engine: at every step the engine's flag and liveness equal the reference
// interpreter's. The reference's own agreement with a fresh load is `step-reference/flagZeroSigns.test.ts`.
import { describe, expect, it } from 'vitest';

import { step } from '../step-reference/step';
import type {
  Operation,
  Result,
  Schema,
  State,
} from '../step-reference/types';
import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusRoot } from './fixtures/corpus/types';
import type { AuthoredSchema } from '../../types/jsonSchema';

/** Context of every scene: `neg` holds when the object's `k` is a negative zero or below zero. */
const CONTEXT = { neg: (o: { k: number }) => 1 / o.k < 0 };

/** One scene: a derived zero whose sign a flag reads, and the gate on the same expression where present. */
interface ZeroSignScene {
  /** Unique name used in test titles. */
  readonly name: string;
  /** Authored form. */
  readonly schema: object;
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
  },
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
    },
    value: { t: 1, g: 'x' },
    gate: '/g',
  },
];

/** Writes of `/t` after the load, in order. */
const WRITES = [2, 1, 3];

/** The flag of `f` and, where the scene has a gate, its liveness, after the load and each write. */
type Observed = readonly string[];

/**
 * Play a scene through the reference interpreter.
 * @param scene - Scene to play.
 * @returns `visible <flag>` and, with a gate, `live <liveness>` per step.
 */
const playReference = (scene: ZeroSignScene): Observed => {
  let state: State | undefined;
  const operations: Operation[] = [
    { kind: 'load', value: { ...scene.value }, context: CONTEXT } as Operation,
    ...WRITES.map((value) => ({ path: '/t', value }) as Operation),
  ];
  return operations.map((operation) => {
    const result: Result = step(scene.schema as Schema, state, operation);
    state = result.state;
    const visible = result.readings.get('/f')?.flags?.visible;
    return scene.gate
      ? `visible ${visible} live ${result.readings.get(scene.gate)?.isLive === true}`
      : `visible ${visible}`;
  });
};

/**
 * Play a scene through the engine.
 * @param scene - Scene to play.
 * @returns The same lines as `playReference`, from the mounted nodes.
 */
const playEngine = (scene: ZeroSignScene): Observed => {
  const root = mountForm(scene.schema as AuthoredSchema, { ...scene.value }, CONTEXT);
  const observe = (node: CorpusRoot) => {
    const visible = Reflect.get(node.find('/f')!, 'isVisible');
    const gate = scene.gate && node.find(scene.gate);
    return scene.gate
      ? `visible ${visible} live ${gate ? Reflect.get(gate, 'isActive') === true : false}`
      : `visible ${visible}`;
  };
  return [
    observe(root),
    ...WRITES.map((value) => {
      root.find('/t')!.setValue(value);
      return observe(root);
    }),
  ];
};

describe('the engine\'s flags and gates over a zero whose sign changes equal the reference interpreter\'s', () => {
  for (const scene of SCENES)
    it(`${scene.name}: the flag and the liveness at every step`, () => {
      expect(playEngine(scene)).toEqual(playReference(scene));
    });
});
