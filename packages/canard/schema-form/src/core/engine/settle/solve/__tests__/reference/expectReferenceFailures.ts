import { expect } from 'vitest';

import { equals } from '@winglet/common-utils/object';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { DeclarationEvaluation } from '../../../types/settlementFailure';
import { observeReferenceFailures } from './observeReferenceFailures';
import type { replayReferenceSolve } from './replayReferenceSolve';

/**
 * Compare failures per occurrence and target, and use the reference's native public
 * order when compatible reference schedules emit callbacks in different orders.
 * @param evaluations - Ordered evaluations returned by the pure solver
 * @param reference - Native callback transcript and its alternative schedule
 * @param label - Form and source operation for a comparison failure
 */
export const expectReferenceFailures = (
  evaluations: readonly DeclarationEvaluation[],
  reference: ReturnType<typeof replayReferenceSolve>,
  label: string,
): void => {
  const actual = evaluations.flatMap(({ declaration, error, target }) =>
    error
      ? [
          [
            error.details.path,
            declaration,
            target?.path.reduce<string>(appendSegment, ''),
          ],
        ]
      : [],
  );
  const { before, after, failures, reports, reverseReferenceOrder } = reference;
  const forward = observeReferenceFailures(failures, before, after);
  const reverse = forward.length > 1 ? reverseReferenceOrder() : undefined;
  const alternate = reverse
    ? observeReferenceFailures(reverse.failures, before, reverse.after)
    : forward;
  if (equals(forward, alternate)) {
    expect(actual, label + ' emitted failure occurrences and targets').toEqual(
      forward,
    );
    return;
  }
  const occurrences = (list: readonly unknown[][]) =>
    list.reduce((counts, occurrence) => {
      const key = JSON.stringify(occurrence);
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return counts;
    }, new Map<string, number>());
  expect(occurrences(actual), label + ' scoped failure multiplicities').toEqual(
    occurrences(forward),
  );
  expect(occurrences(alternate), label + ' reference schedule targets').toEqual(
    occurrences(forward),
  );
  const actualReports = [
    ...new Map(
      actual.map(([path, declaration]) => [
        JSON.stringify([path, declaration]),
        [path, declaration],
      ]),
    ).values(),
  ];
  const published = reports.map(({ path, schemaPath }) => [path, schemaPath]);
  expect(
    reverse?.reports.map(({ path, schemaPath }) => [path, schemaPath]),
    label + ' reference public report order under reversal',
  ).toEqual(published);
  expect(actualReports, label + ' native public report order').toEqual(
    published,
  );
};
