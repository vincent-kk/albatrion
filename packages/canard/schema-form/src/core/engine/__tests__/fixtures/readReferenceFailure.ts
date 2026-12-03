import { FormErrorCode } from '@/schema-form/errors';

import type { DeclarationFailure } from '../step-reference/types';

/**
 * Read an authored failure in the public diagnostic vocabulary.
 * @param failure - Surviving failure at one authored declaration.
 * @returns Public code, addressed occurrence, and the rejected target's provenance.
 */
export function readReferenceFailure(failure: DeclarationFailure) {
  const { path, schemaPath } = failure;
  const kind =
    'code' in failure
      ? failure.code
      : failure.kind === 'gate' && schemaPath.endsWith('/if')
        ? FormErrorCode.GuardFailed
        : FormErrorCode.ExpressionThrew;
  return {
    kind,
    members: [{ path, schemaPath }],
    ...(failure.kind === 'injectTarget' && {
      cause: failure.details.cause,
      sourcePath: failure.details.sourcePath,
    }),
  };
}
