import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import { blueprint } from '@/schema-form/core/engine/processes/compile';
import type { FieldNodeRecord } from '@/schema-form/core/engine/structures/record';
import type {
  ValidationIssue,
  Validator,
} from '@/schema-form/core/engine/processes/validate';
import { fieldNodeFactory } from '@/schema-form/core/surface/utils/fieldNodeFactory';
import type { FormErrorReporter } from '@/schema-form/errors';

import { numberArrayItems } from '../../../__tests__/fixtures/numberArrayItems';

import { PathKeyedSet } from '../../foundations/utils/pathIndex/PathKeyedSet';

/** Test view of the record created by the public tree factory. */
export interface DispatchTestNode extends FieldNodeRecord<DispatchTestNode> {
  /** The shipping runtime's public getter; plain structural counterparts omit it. */
  readonly unboundErrors?: readonly ValidationIssue[];
}

/** Check the runtime shape without a type assertion. */
const isDispatchTestNode = (value: unknown): value is DispatchTestNode =>
  value !== null &&
  typeof value === 'object' &&
  'runtime' in value &&
  'rootNode' in value &&
  '__childrenByName__' in value;

/**
 * Build a real tree for dispatcher tests.
 * @param schema - Authored schema to analyze
 * @param snapshot - Optional source retained for reset tests
 * @param validator - Selected validator for conditional schemas
 * @param errorReporter - Observer for structured guard records
 * @returns Root record and its per-tree runtime
 */
export const createDispatchTree = (
  schema: BlueprintSchema,
  snapshot?: unknown,
  validator?: Validator,
  errorReporter?: FormErrorReporter,
) => {
  const created: unknown = fieldNodeFactory(
    blueprint(schema),
    {
      errorReporter,
      diagnostics: { status: 'stable' },
      loadSnapshot: snapshot,

      misfitPaths: new PathKeyedSet(),
    },
    validator,
  );
  if (!isDispatchTestNode(created))
    throw new Error('Tree factory omitted its record');
  const root = created;
  numberArrayItems(root);
  return { root, runtime: root.runtime };
};
