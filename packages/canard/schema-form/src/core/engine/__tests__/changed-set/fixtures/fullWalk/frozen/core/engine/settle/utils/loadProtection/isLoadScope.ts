// Frozen for judge W from src/core/engine/settle/utils/loadProtection/isLoadScope.ts at 544b08ba1.
import type { FieldPath } from '@/schema-form/core/engine/settle/types/address';
import type { LoadProtection } from '@/schema-form/core/engine/settle/types/sourceState';
import { isWithinPath } from '../readings/isWithinPath';

/**
 * Check whether a field is within the operation's loaded subtrees.
 * @param load - Optional load scope and retained initial sources
 * @param path - Concrete address to check
 * @returns Whether this field is subject to the initial-source protection
 */
export const isLoadScope = (
  load: LoadProtection | undefined,
  path: FieldPath,
): boolean => load?.scopes.some((scope) => isWithinPath(scope, path)) ?? false;
