import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;

/** A form with a field per step, each declared from its number. */
const chain = (length: number, declare: (step: number) => object) =>
  ({
    type: 'object',
    properties: Object.fromEntries(
      Array.from({ length }, (_, step) => ['f' + step, declare(step)]),
    ),
  }) as AuthoredSchema;

describe('an input whose rules follow each other without a cycle', () => {
  const steps = 1_100;
  const last = '/f' + (steps - 1);

  it.each<[string, (step: number) => object, number]>([
    [
      'formulas',
      (step) => ({
        ...number,
        ...(step > 0 && { controls: { derived: `../f${step - 1} + 1` } }),
      }),
      steps,
    ],
    [
      'conditions and defaults',
      (step) => ({
        ...number,
        ...(step > 0 && {
          default: 1,
          controls: { active: `../f${step - 1} === 1` },
        }),
      }),
      1,
    ],
    [
      'handlers',
      (step) => ({
        ...number,
        controls: {
          inject: (value: unknown) =>
            typeof value === 'number' && step < steps - 1
              ? { ['../f' + (step + 1)]: value + 1 }
              : undefined,
        },
      }),
      steps,
    ],
  ])('settles however long the chain of %s is', (_title, declare, value) => {
    const { root } = replayInputs(chain(steps, declare), { f0: 0 }, [
      { set: ['/f0', 1] },
    ]);
    expect(root.find(last)?.value).toBe(value);
  });

  it('settles when every step opens rows inside rows', () => {
    const stages = 400;
    const properties: Record<string, object> = { s0: number };
    const stored: Record<string, unknown> = { s0: 0 };
    for (let stage = 0; stage < stages; stage++) {
      stored['l' + stage] = [[[1]]];
      properties['l' + stage] = {
        type: 'array',
        items: { type: 'array', items: { type: 'array', items: number } },
        controls: { active: `../s${stage} === 1` },
      };
      properties['s' + (stage + 1)] = {
        ...number,
        controls: { derived: `(../l${stage})?.[0]?.[0]?.[0]` },
      };
    }
    const { root } = replayInputs(
      { type: 'object', properties } as AuthoredSchema,
      stored,
      [{ set: ['/s0', 1] }],
    );
    expect(root.find('/s' + stages)?.value).toBe(1);
  });
});

describe('rows made after the wave limit', () => {
  const outer = 1_060;
  const inner = 20;
  /** A row whose formulas follow each other. */
  const row = {
    type: 'object',
    properties: Object.fromEntries(
      Array.from({ length: inner }, (_, step) => [
        'g' + step,
        step > 0
          ? { ...number, controls: { derived: `../g${step - 1} + 1` } }
          : number,
      ]),
    ),
  };
  /** The chain of formulas ends with a handler that makes the first row of the list. */
  const ending = (rest: object): AuthoredSchema => {
    const inject = (value: unknown) =>
      value === outer ? { '../l0': [{ g0: 1 }] } : undefined;
    const { properties } = chain(outer, (step) => ({
      ...number,
      controls: {
        ...(step > 0 && { derived: `../f${step - 1} + 1` }),
        ...(step === outer - 1 && { inject }),
      },
    }));
    return {
      type: 'object',
      properties: { ...properties, ...rest },
    } as AuthoredSchema;
  };

  it('may go through all rules of a row', () => {
    const { root } = replayInputs(
      ending({ l0: { type: 'array', items: row } }),
      { f0: 0 },
      [{ set: ['/f0', 1] }],
    );
    expect(root.find('/l0/0/g' + (inner - 1))?.value).toBe(inner);
  });

  it('may go through them again in each row inside a row', () => {
    const levels = 5;
    const last = 'g' + (inner - 1);
    const inject = (value: unknown) =>
      typeof value === 'number' && value < levels * inner
        ? { '../kids': [{ g0: value + 1 }] }
        : undefined;
    const nested = {
      type: 'object',
      properties: {
        ...row.properties,
        [last]: {
          ...number,
          controls: { derived: `../g${inner - 2} + 1`, inject },
        },
        kids: { type: 'array', items: { $ref: '#/properties/l0/items' } },
      },
    };
    const { root } = replayInputs(
      ending({ l0: { type: 'array', items: nested } }),
      { f0: 0 },
      [{ set: ['/f0', 1] }],
    );
    const path = '/l0/0' + '/kids/0'.repeat(levels - 1) + '/' + last;
    expect(root.find(path)?.value).toBe(levels * inner);
  });
});
