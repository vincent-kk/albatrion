import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { DerivedKey } from '../../types/fieldMemory';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

/** Form whose derivation is authored before the rule supplying its source. */
const chain = {
  type: 'object',
  properties: {
    final: {
      type: 'number',
      controls: { derived: '(../intermediate ?? 0) + 1', watch: ['../watch'] },
    },
    intermediate: {
      type: 'number',
      controls: { derived: '(../seed ?? 0) * 2' },
    },
    seed: { type: 'number' },
    watch: { type: 'boolean' },
  },
};

it('completes a derived chain before a dependent formula reads its publication', () => {
  const source = { seed: 5, watch: true };
  const actual = solve(makeSolveInput(chain, source));
  const reference = step(chain, undefined, { kind: 'load', value: source });
  expect(actual.kind).toBe('solved');
  if (actual.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(actual.view.output).toEqual(reference.readings.get('')?.output);
  expect(
    actual.derivedAdvance.map((advance) => [
      advance.value,
      advance.key?.inputs,
    ]),
  ).toEqual([
    [11, [10, true]],
    [10, [5]],
  ]);
});

it('retains the held source and incoming key when a stale formula throws', () => {
  const schema = {
    type: 'object',
    properties: {
      seed: { type: 'number' },
      held: { type: 'number', controls: { derived: '@.compute(../seed)' } },
    },
  };
  const source = { seed: 2, held: 7 };
  const ready = makeSolveInput(schema, source);
  const context = {
    compute: () => {
      throw new Error('declared failure');
    },
  };
  const result = solve({ ...ready, context });
  const reference = step(schema, undefined, {
    kind: 'load',
    value: source,
    context,
  });
  expect(result.kind).toBe('solved');
  if (result.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(result.view.output).toEqual(reference.readings.get('')?.output);
  expect(result.derivedAdvance).toEqual([]);
  expect(result.evaluations.filter((outcome) => outcome.error)).toHaveLength(1);
});

it('advances a suppressed formula key while keeping its raw source', () => {
  const source = { seed: 2, intermediate: 12, final: 7, watch: false };
  const result = solve({
    ...makeSolveInput(chain, source),
    disableAutomaticWrites: true,
  });
  const reference = step(chain, undefined, {
    kind: 'load',
    value: source,
    disableAutomaticWrites: true,
  });
  expect(result.kind).toBe('solved');
  if (result.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(result.view.output).toEqual(reference.readings.get('')?.output);
  const keys = result.derivedAdvance.flatMap(({ key }): DerivedKey[] =>
    key ? [key] : [],
  );
  expect(keys.map(({ inputs }) => inputs)).toEqual([[12, false], [2]]);
  expect(result.derivedAdvance.every(({ value }) => value === undefined)).toBe(
    true,
  );
});
