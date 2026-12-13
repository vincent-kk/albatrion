import { expect } from 'vitest';

import { parsePointerSegments } from '@/schema-form/helpers/jsonPointer';

import type { inject } from '../../../../__tests__/step-reference/inject';
import type { DeclarationFailure } from '../../../../__tests__/step-reference/types';
import { withoutCallableIdentity } from '../../../__tests__/fixtures/withoutCallableIdentity';
import type { SolvedView } from '../../../types/solvedState';
import { collectInjects } from '../../utils/injects/collectInjects';
import { comparisonStats } from './comparisonStats';
import { fixtureTargetAdmission } from './fixtureTargetAdmission';
import { noteInjectFeatures } from './noteInjectFeatures';
import { readBaseline } from './readBaseline';
import { readInjectAttachments } from './readInjectAttachments';
import { recordHandlerReturns } from './recordHandlerReturns';
import { referenceCharges } from './referenceCharges';

/**
 * Compare one real reference layer and an invocation over its fixed solved snapshots.
 * @param oracle - Independent layer invocation with its own budget check.
 * @param input - Reference's current and previous complete solution and charge state.
 * @returns Oracle output unchanged so the reference can continue its own settlement.
 */
export function compareInjects(
  oracle: typeof inject,
  input: Parameters<typeof inject>,
): ReturnType<typeof inject> {
  const [fields, projection, reference] = input;
  const prior = readBaseline(fields, reference.seen);
  const current = readBaseline(
    fields,
    new Map(
      [...projection.bySlot.values()].map((reading) => [
        reading.instance,
        reading,
      ]),
    ),
    { projection, context: reference.context },
  );
  const captured = recordHandlerReturns(fields, projection);
  const checks: (() => void)[] = [];
  const injects = readInjectAttachments(
    input,
    captured.calls,
    (key, instance, value, context, originalContext) => {
      checks.push(() => {
        const expected = captured.calls.get(key);
        expect(value).toEqual(expected?.input);
        expect(withoutCallableIdentity(context)).toEqual(
          withoutCallableIdentity(expected?.context),
        );
        expect(context).not.toBe(originalContext);
        expect(
          context.context,
          'Handler form context must be detached',
        ).not.toBe(originalContext.context);
        const originalValue = current.fields.get(instance)?.output;
        if (originalValue !== null && typeof originalValue === 'object')
          expect(
            value,
            'Handler input must be detached from the solved field output',
          ).not.toBe(originalValue);
      });
    },
  );
  const view: SolvedView = {
    ...current,
    defaultPlaces: [],
    latentDefaultPlaces: [],
    defaultDependencies: [],
    injects,
    resetInteraction: [],
  };
  const layer = collectInjects(prior, view);
  expect(checks).toHaveLength(0);
  const before = reference.calls.length;
  const charges = new Set<string>();
  const failures = new Map<string, DeclarationFailure>();
  referenceCharges.attempts = charges;
  let expected: ReturnType<typeof inject>;
  try {
    expected = oracle(fields, captured.projection, {
      ...reference,
      recordFailure(failure) {
        failures.set(`${failure.instance}:${failure.declaration}`, failure);
        reference.recordFailure?.(failure);
      },
    });
  } finally {
    referenceCharges.attempts = undefined;
  }
  const keys = layer.firings.map(
    ({ instance, declaration }) => `${instance}:${declaration}`,
  );
  expect([...keys].sort()).toEqual([...charges].sort());
  if (expected.error) {
    for (const member of expected.error.members)
      expect(keys).toContain(`${member.instance}:${member.declaration}`);
    expect(checks).toHaveLength(0);
    comparisonStats.layers++;
    return expected;
  }

  const referenceCalls = reference.calls.slice(before);
  expect([...keys].sort()).toEqual(
    referenceCalls
      .map(({ instance, declaration }) => `${instance}:${declaration}`)
      .sort(),
  );
  const { evaluations, writes } = layer.collectWrites(
    undefined,
    fixtureTargetAdmission(fields[0]?.template, projection.readings),
  );
  expect(checks).toHaveLength(referenceCalls.length);
  for (const check of checks) check();
  expect(
    writes.map(({ value, target, origin }) => ({
      target,
      value,
      declaration: Number(origin.rule.declaration),
      source: view.fields.get(origin.rule.instance)?.context.dataPath,
    })),
  ).toEqual(
    expected.writes.map(({ path, value, declaration, source }) => ({
      target: { segments: parsePointerSegments(path) },
      value,
      declaration,
      source,
    })),
  );
  expect(evaluations).toHaveLength(referenceCalls.length);
  for (const { instance, declaration, error } of evaluations) {
    const called = captured.calls.get(`${instance}:${declaration}`);
    expect(called).toBeDefined();
    const failure = failures.get(`${instance}:${declaration}`);
    if (failure?.kind === 'injectTarget')
      expect(error).toMatchObject({
        code: failure.code,
        details: { path: failure.path, ...failure.details },
      });
    else if (called && 'cause' in called)
      expect(error?.details).toMatchObject({ cause: called.cause });
    else expect(error).toBeUndefined();
  }
  comparisonStats.layers++;
  comparisonStats.injectWrites += writes.length;
  noteInjectFeatures(input, expected, referenceCalls, captured.calls);
  return expected;
}
