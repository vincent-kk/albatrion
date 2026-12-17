import type { FieldNodeRecord } from '../../../../structures/record';
import { isAutomaticValidation } from '../../../../foundations/utils/validationMode/isAutomaticValidation';

/** Read the committed Form policy and its unreleased prior values.
 * @param node - Occurrence sharing the current root runtime.
 * @returns The committed policy and prior values, or undefined outside OnChange. */
export const readFieldNodeRevealPolicy = <Self extends FieldNodeRecord<Self>>(
  node: Self,
) =>
  isAutomaticValidation(node.rootNode.runtime.validationMode)
    ? node.rootNode.runtime.revealPolicy
    : undefined;
