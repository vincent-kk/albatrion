import { FormErrorCode, SchemaFormError } from '../../../../../../errors';
import type { FieldNodeRecord } from '../../../../record';
import type { Publication } from '../../../../record';

/**
 * Return a committed failure to a direct caller when no dispatch chain owns it.
 * @param context - Already published settlement with ordered surviving failures
 * @throws The individual failure or a bundle in occurrence order
 */
export function throwUnclaimedOperationFailures<
  Self extends FieldNodeRecord<Self>,
>(context: Publication<Self>): void {
  const failures = context.failures;
  if (!failures?.length) return;
  const runtime = context.root.runtime;
  if (runtime.entryDepth && runtime.chainErrors) return;
  throw failures.length === 1
    ? failures[0]
    : new SchemaFormError(
        FormErrorCode.MultipleErrors,
        'Multiple settlement errors',
        {
          errors: failures,
        },
      );
}
