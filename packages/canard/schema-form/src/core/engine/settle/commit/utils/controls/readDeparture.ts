import { cloneLite } from '@winglet/common-utils/object';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { CommitInput } from '../../../types/commit';
import type { ModelValue } from '../../../types/modelData';
import type { DeclarationEvaluation } from '../../../types/settlementFailure';
import type { FieldReading } from '../../../types/solvedState';
import { evaluateCommitPredicate } from './evaluateCommitPredicate';
import { isModelValue } from '../../../utils/readings/isModelValue';

/**
 * Read an own departure decision against the preceding successful commit.
 * @param input - Checkpoint, prior values and resolver registrations
 * @param field - Reading of the departing lifetime at entry
 * @param evaluations - Outcomes used to report exceptions in occurrence order
 * @returns Clear or replacement, null for explicit keep, or absence for inheritance
 */
export function readDeparture(
  input: Extract<CommitInput, { kind: 'solved' }>,
  field: FieldReading,
  evaluations: DeclarationEvaluation[],
): { value: ModelValue } | null | undefined {
  const { instance, departure, context } = field;
  const unset = departure.unsetOnInactive;
  const record = (declaration: string, cause: unknown, message: string) => {
    evaluations.push({
      instance,
      declaration,
      error: new SchemaFormError(FormErrorCode.ExpressionThrew, message, {
        path: context.dataPath,
        schemaPath: declaration,
        cause,
      }),
    });
  };
  const resolverFailed = `Inactive value resolver failed at ${context.dataPath}`;
  try {
    if (
      unset === true ||
      (typeof unset === 'object' &&
        evaluateCommitPredicate(
          unset,
          context,
          input.baseline,
          departure.unsetOnInactiveHost,
        ))
    )
      return { value: undefined };
  } catch (cause) {
    record(
      departure.declaration,
      cause,
      `Exit policy expression failed at ${departure.declaration}`,
    );
  }
  let result: ModelValue;
  const invoke =
    input.runResolver ?? (<Result>(callback: () => Result) => callback());
  let index = 0;
  for (const registration of input.resolvers) {
    if (registration.instance !== instance) continue;
    const declaration = appendSegment(
      appendSegment(context.schemaPath, 'onInactive'),
      index++,
    );
    try {
      const value = invoke(() =>
        registration.resolver(cloneLite(field.output), cloneLite(context)),
      );
      if (value !== undefined && isModelValue(value)) result = value;
      evaluations.push({ instance, declaration });
    } catch (cause) {
      record(declaration, cause, resolverFailed);
    }
  }
  if (result !== undefined) return { value: result };
  const fallback = departure.inactiveValue;
  const declaration =
    departure.inactiveValueDeclaration ?? departure.declaration;
  try {
    const value =
      typeof fallback === 'function'
        ? invoke(() => fallback(cloneLite(field.output), cloneLite(context)))
        : fallback;
    if (typeof fallback === 'function')
      evaluations.push({ instance, declaration });
    if (value !== undefined) return { value };
  } catch (cause) {
    record(declaration, cause, resolverFailed);
  }
  return departure.hasOwnSetting ? null : undefined;
}
