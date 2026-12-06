import { assertValidationRootReady } from '@/schema-form/core/engine/validation';
import { isValidator } from '@/schema-form/core/engine/validation/utils/guard/isValidator';
import { evictValidationRoot } from '@/schema-form/core/engine/validation/utils/lifetime/evictValidationRoot';
import type { FieldNode } from '@/schema-form/core/surface';
import { requireRuntimeFieldNode } from '@/schema-form/core/surface/runtime/requireRuntimeFieldNode';

/**
 * Exercise whole-schema validation and release on a replay with no retained validator registration.
 * @param node - Mounted generated form with a synchronous validator
 * @param observeHandler - Records the verifier's model-value argument in a taint run
 * @returns Nothing; the engine compiles, checks and evicts through its validator lifecycle
 */
export function validateReplayOutput(node: FieldNode, observeHandler?: (args: unknown[]) => void): void {
  const root = requireRuntimeFieldNode(node, true);
  const { validator, blueprint } = root.runtime;
  const validate = assertValidationRootReady(root);
  if (!validate || !isValidator(validator)) throw new Error('Generated validation requires an authored validator');
  try {
    const value = node.outputValue;
    observeHandler?.([value]);
    validate(value);
  } finally {
    evictValidationRoot(validator, blueprint.schema);
  }
}
