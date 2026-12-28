import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type {
  ContributionInput,
  ExpressionInput,
  FlagsInput,
} from '../../../../../structures/contract/types/graphInput';

/** Flags whose expressions need one binding for each contributing declaration. */
export const FLAG_NAMES = [CONTROL_KEY.visible, CONTROL_KEY.readOnly, CONTROL_KEY.disabled] as const;

/** The one expression the facets state for a flag: undefined for none, null for several. */
export function readFlagExpression(
  facets: readonly ContributionInput[],
  name: keyof FlagsInput,
): ExpressionInput | null | undefined {
  let found: ExpressionInput | undefined;
  for (const facet of facets) {
    const flag = facet.flags?.[name];
    if (typeof flag !== 'object') continue;
    if (found) return null;
    found = flag;
  }
  return found;
}
