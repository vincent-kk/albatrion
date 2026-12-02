import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { FieldPath } from '../../types/address';
import type { SolvedView } from '../../types/solvedState';
import type { ReadProtectionTypes } from '../../types/sourceState';

/**
 * Bind the protection lookup to the current solution's type and strategy facts.
 * @param types - Kinds selected at concrete addresses in the initialization scope.
 * @param strategies - Slot ownership for that same scope.
 * @returns A typed token-path lookup with no dependency on working source edits.
 */
export function createProtectionTypeReader(
  types: SolvedView['loadTypes'],
  strategies: SolvedView['loadStrategies'],
): ReadProtectionTypes {
  return Object.assign(
    (path: FieldPath) => types?.get(path.reduce<string>(appendSegment, '')),
    {
      readStrategy: (path: FieldPath) =>
        strategies?.get(path.reduce<string>(appendSegment, '')),
    },
  );
}
