import { expect, it } from 'vitest';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import { compareDeclarationFailures } from '../utils/budget/compareDeclarationFailures';
import { recordEvaluations } from '../utils/budget/recordEvaluations';
import type { FailedEvaluation } from '../utils/budget/recordEvaluations';

/** Matching authored clause reused to isolate each report tiebreak. */
const failure: FailedEvaluation = {
  instance: 1,
  declaration: '#/controls/active',
  reportingDeclaration: { id: 0, order: [] },
  occurrence: [],
  error: new SchemaFormError(FormErrorCode.ExpressionThrew, 'Gate failed'),
};

it('orders an absent target before a target at the root', () => {
  const targeted = { ...failure, target: { path: [], slot: 'root' } };
  expect([targeted, failure].sort(compareDeclarationFailures)).toEqual([
    failure,
    targeted,
  ]);
});

it('orders a position before a property name in the same occurrence path', () => {
  const named = { ...failure, instance: 2, occurrence: ['items', '0'] };
  const positioned = { ...failure, occurrence: ['items', 2] };
  expect([named, positioned].sort(compareDeclarationFailures)).toEqual([
    positioned,
    named,
  ]);
});

it('keeps the first failure order after a success and another failure', () => {
  const later = { ...failure, instance: 2 };
  const tracked = new Map<string, FailedEvaluation | undefined>();
  recordEvaluations(tracked, [
    failure,
    later,
    { ...failure, error: undefined },
    failure,
  ]);
  expect(
    [...tracked.values()]
      .filter((entry) => entry !== undefined)
      .sort(compareDeclarationFailures),
  ).toEqual([failure, later]);
});
