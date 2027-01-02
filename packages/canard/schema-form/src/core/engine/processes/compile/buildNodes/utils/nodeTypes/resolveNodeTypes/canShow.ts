import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import { appliesWithOneOf } from './appliesWithOneOf';

/**
 * Tell whether a field can be a container while one of some declarations applies: on some way to it nothing that applies with it leaves
 * the container out.
 * @param some - Declarations of the slot.
 * @param excluding - Those of the slot that leave the container out (`listExcluding`).
 * @returns True without asking a condition where nothing leaves it out.
 */
export const canShow = (
  some: readonly PropertyDeclaration[],
  excluding: readonly PropertyDeclaration[],
): boolean =>
  excluding.length === 0
    ? some.length > 0
    : some.some((each) => !appliesWithOneOf(each, excluding));
