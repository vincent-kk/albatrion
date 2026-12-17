import type { StaticFlags } from '../../../../../structures/graph/types/staticFlags';
import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';

/**
 * Read the static part of a field's presentation flags from its facets (MODEL 38): `visible` starts true and
 * joins stated booleans by conjunction; `readOnly` and `disabled` start false and join by disjunction, and the
 * `readOnly` keyword joins `readOnly`. Expression flags are not read here; they are occurrences of their own.
 * @param facets - Facet contributions of the field.
 * @returns The frozen static flags.
 */
export function readStaticFlags(facets: readonly ContributionInput[]): StaticFlags {
  let visible = true;
  let readOnly = false;
  let disabled = false;
  for (const { flags, readOnly: keyword } of facets) {
    if (keyword) readOnly = true;
    if (typeof flags?.visible === 'boolean') visible = visible && flags.visible;
    if (typeof flags?.readOnly === 'boolean') readOnly = readOnly || flags.readOnly;
    if (typeof flags?.disabled === 'boolean') disabled = disabled || flags.disabled;
  }
  return Object.freeze({ visible, readOnly, disabled });
}
