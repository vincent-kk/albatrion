// Frozen for judge W from src/core/engine/settle/utils/loadProtection/createProtectionTypeReader.ts at 544b08ba1.
import { appendSegment } from '../../../../../helpers/jsonPointer/utils/appendSegment';

import type { FieldPath } from '@/schema-form/core/engine/settle/types/address';
import type { SolvedView } from '@/schema-form/core/engine/settle/types/solvedState';
import type { ReadProtectionTypes } from '@/schema-form/core/engine/settle/types/sourceState';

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
