import { EVIDENCE_KEY_OWN_TYPES } from '@/schema-form/core/engine/foundations/constants/declarationEvidence';

import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import { givesContainer } from '../../nodeTypes/givesContainer';
import { statesType } from './statesType';

/**
 * Give a declaration the object or the list that the structure of others implies for it: an open branch says by its `properties`
 * or its rows what the field is, as the field does by its own. A type that is written needs no such evidence.
 * @param declaration - The declaration that states the branch, or the branch with its reference and `allOf`; gains the kinds
 *   (`PropertyDeclaration.ownTypes`) unless it writes a type or has a structure itself.
 * @param sources - The declarations that can imply them, in order.
 */
export function implyContainer(
  declaration: PropertyDeclaration,
  sources: readonly PropertyDeclaration[],
): void {
  if (statesType(declaration) || givesContainer(declaration)) return;
  const source = sources.find((each) => !statesType(each) && givesContainer(each));
  if (source)
    Object.defineProperty(declaration, EVIDENCE_KEY_OWN_TYPES, {
      value: source.ownTypes,
      configurable: true,
    });
}
