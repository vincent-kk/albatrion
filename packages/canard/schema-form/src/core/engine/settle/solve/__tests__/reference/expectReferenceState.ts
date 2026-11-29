import { expect } from 'vitest';

import { clone } from '@winglet/common-utils/object';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { ConditionProvider } from '../../../../__tests__/step-reference/compileCondition';
import type { Schema, State } from '../../../../__tests__/step-reference/types';
import { solve } from '../../solve';
import { freezeSolveInput } from '../freezeSolveInput';
import { expectBudgetMembers } from './expectBudgetMembers';
import type { FirstSolveFacts } from './firstSolveFacts';
import { isBoundReferencePlace } from './isBoundReferencePlace';
import { observeReferenceAdvances } from './observeReferenceAdvances';
import { observeReferenceFailures } from './observeReferenceFailures';
import { observeReferenceFields } from './observeReferenceFields';
import { observeSolvedFields } from './observeSolvedFields';
import { replayReferenceSolve } from './replayReferenceSolve';

/**
 * Compare complete solutions for a source state obtained exclusively through the reference.
 * @param schema - Authored schema independently compiled by both sides
 * @param state - Raw store, identities and incoming working keys
 * @param facts - Capture taken before the native reference starts its first Solve
 * @param label - Exact generated form and operation for replay
 * @param provider - Optional shared condition provider
 */
export const expectReferenceState = (
  schema: Schema,
  state: State,
  facts: FirstSolveFacts,
  label: string,
  provider?: ConditionProvider,
) => {
  const { input, solution, before, after, failures } = replayReferenceSolve(
    schema,
    state,
    facts,
    provider,
  );
  const frozen = freezeSolveInput({
    ...input,
    sources: clone(input.sources),
    memory: clone(input.memory),
    context: clone(input.context),
    load: clone(input.load),
  });
  const actual = solve(frozen);
  expect([...frozen.sources], label + ' frozen raw sources').toEqual([
    ...input.sources,
  ]);
  expect([...frozen.memory], label + ' frozen memory').toEqual([
    ...input.memory,
  ]);
  const projection = actual.kind === 'solved' ? actual.view : actual.diagnostic;
  expect(actual.kind, label + ' solution kind').toBe(
    solution.error ? 'budget' : 'solved',
  );
  expect(projection.output, label + ' published output').toEqual(
    solution.projection.readings.get('')?.output,
  );
  const expected = observeReferenceFields(after, solution.projection);
  expect(projection.fields.size, label + ' live lifetime count').toBe(
    Object.keys(expected).length,
  );
  expect(
    observeSolvedFields(projection),
    label + ' live field readings and settings',
  ).toEqual(expected);
  expect(
    actual.evaluations.flatMap(({ declaration, error, target }) =>
      error
        ? [
            [
              error.details.path,
              declaration,
              target?.path.reduce<string>(appendSegment, ''),
            ],
          ]
        : [],
    ),
    label + ' ordered failure occurrences and targets',
  ).toEqual(observeReferenceFailures(failures, before, after));
  if (actual.kind !== 'solved') {
    expect(
      actual.failure.kind === 'lineage' ? 'materialize' : 'solve',
      label + ' budget class',
    ).toBe(solution.error?.kind);
    if (!solution.error) throw new Error('Reference budget has no failure');
    expectBudgetMembers(input, actual, solution.error, after, label);
    return { input, actual };
  }
  const knownInstances = new Set(
    before.filter(isBoundReferencePlace).map(({ slot }) => slot.instance),
  );
  expect(
    actual.lineageAdvances
      .flatMap((advance) =>
        advance.kind === 'created'
          ? [advance.instance.source.path.reduce<string>(appendSegment, '')]
          : [],
      )
      .sort(),
    label + ' created places',
  ).toEqual(
    after
      .filter(
        (field) =>
          !knownInstances.has(field.slot.instance) &&
          isBoundReferencePlace(field),
      )
      .map(({ path }) => path)
      .sort(),
  );
  const actualAdvances = Object.fromEntries(
    actual.derivedAdvance.map(({ instance, ...advance }) => [
      projection.fields.get(instance)?.context.dataPath ??
        [...input.sources.values()]
          .find((source) => source.instance === instance)
          ?.path.reduce<string>(appendSegment, ''),
      advance,
    ]),
  );
  expect(actualAdvances, label + ' derived advances').toEqual(
    observeReferenceAdvances(after, state, solution.projection),
  );
  return { input, actual };
};
