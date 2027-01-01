import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { ContributionInput, Kind } from '../../../../../structures/contract/types/graphInput';
import { hasSeveralPlaces } from '../../../../../structures/contract/utils/kinds/hasSeveralPlaces';

/**
 * Tell whether one input edits an object or a list of a field whole: the field takes several kinds, and no declaration that applies gives
 * children for one of them, so there is nothing to divide the value by.
 * @param kinds - The kinds that decide the node.
 * @param contributions - The declarations that apply.
 */
export const isEditedWhole = (
  kinds: readonly Kind[],
  contributions: readonly ContributionInput[],
): boolean =>
  hasSeveralPlaces(kinds) &&
  !contributions.some(
    ({ children }) =>
      (children?.hasNames && kinds.includes(SCHEMA_TYPE_OBJECT)) ||
      (children?.hasRows && kinds.includes(SCHEMA_TYPE_ARRAY)),
  );
