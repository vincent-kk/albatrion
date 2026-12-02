import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { SolvedView } from '../../types/solvedState';
import type { ReadProtectionTypes } from '../../types/sourceState';

/**
 * Bind the protection lookup to the current solution's type and strategy facts.
 * @param types - Kinds selected at concrete addresses in the initialization scope.
 * @param strategies - Selected opacity for that same scope, when enabled.
 * @returns A typed token-path lookup with no dependency on working source edits.
 */
export function createProtectionTypeReader(
  types: SolvedView['loadTypes'],
  strategies: SolvedView['loadStrategies'],
): ReadProtectionTypes {
  const read: ReadProtectionTypes = (path) =>
    types?.get(path.reduce<string>(appendSegment, ''));
  if (strategies)
    read.readStrategy = (path) =>
      strategies.get(path.reduce<string>(appendSegment, ''));
  return read;
}
