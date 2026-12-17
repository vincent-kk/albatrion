import { NODE_TYPE_UNION } from '@/schema-form/constants/fieldNodeTypes';

import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

/**
 * Determine whether a deciding row is a data container with a branch interpretation.
 * @param kind - Kind of the deciding row
 * @param hasUnionLayoutChildren - Whether a union row authors named or positioned routes
 * @returns Whether declarations can switch the row between branch and terminal
 */
export function hasBranchLayout(
  kind: string | undefined,
  hasUnionLayoutChildren: boolean | undefined,
): boolean {
  return (
    kind === SCHEMA_TYPE_OBJECT ||
    kind === SCHEMA_TYPE_ARRAY ||
    (kind === NODE_TYPE_UNION && hasUnionLayoutChildren === true)
  );
}
