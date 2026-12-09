import { expect } from 'vitest';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import { declarations } from '../../../../__tests__/step-reference/declarations';
import type { Field, Result } from '../../../../__tests__/step-reference/types';
import type { SolveInput, SolveResult } from '../../../types/solve';

/**
 * Compare budget participants by authored rule and current address, allowing renamed identities.
 * @param input - Working source store with retained owner addresses
 * @param actual - Engine diagnostic and its failure participants
 * @param expected - Reference diagnostic
 * @param after - Reference layout at exhaustion
 * @param label - Replay context for diagnostics
 */
export const expectBudgetMembers = (
  input: SolveInput,
  actual: Extract<SolveResult, { kind: 'budget' }>,
  expected: NonNullable<Result['error']>,
  after: Field[],
  label: string,
): void => {
  const { failure, diagnostic } = actual;
  const rules = declarations(after);
  const owners = new Map(
    [...input.sources.values()].map((source) => [
      source.instance,
      source.path.reduce<string>(appendSegment, ''),
    ]),
  );
  for (const field of diagnostic.fields.values())
    owners.set(field.instance, field.context.dataPath);
  const expectedMembers = expected.members.map((member) => {
    const rule = rules.find(
      ({ order, field }) =>
        order === member.declaration && field.slot.instance === member.instance,
    );
    const schemaPath =
      member.schemaPath ??
      (rule?.kind === 'gate'
        ? rule.condition.schemaPath
        : rule?.derived.expression.schemaPath);
    return [member.path, schemaPath];
  });
  const engineMembers =
    failure.kind === 'arrayExpansion' ? [failure.formula] : failure.members;
  expect(
    engineMembers.map(({ instance, schemaPath, ...member }) => [
      'materializedPath' in member && Array.isArray(member.materializedPath)
        ? member.materializedPath.reduce<string>(appendSegment, '')
        : owners.get(instance),
      schemaPath,
    ]),
    label + ' budget members',
  ).toEqual(expectedMembers);
};
