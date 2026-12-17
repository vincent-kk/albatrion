import { FormErrorCode, SchemaFormError } from '../../../../../../../../errors';
import type { ArrayOperation } from '../../../../../../structures/record';

/**
 * Reject an array verb on a non-array row with its method and node path.
 * @param node - Non-array record supplying the diagnostic path
 * @param operation - Attempted array verb named in the diagnostic
 * @returns Never; every call throws SchemaFormError
 */
export function rejectArrayOperation(
  node: { readonly path: string },
  operation: ArrayOperation,
): never {
  throw new SchemaFormError(
    FormErrorCode.ArrayMethodOnNonArray,
    `Cannot ${operation.kind} non-array node at ${node.path}`,
    { path: node.path, method: operation.kind },
  );
}
