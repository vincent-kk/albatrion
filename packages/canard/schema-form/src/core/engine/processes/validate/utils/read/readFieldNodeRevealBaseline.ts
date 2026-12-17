import type { FieldNodeRecord } from '../../../../structures/record';
import { isAutomaticValidation } from '../../../../foundations/utils/validationMode/isAutomaticValidation';

/** Read a node's unreleased eligibility history.
 * @param node - Occurrence sharing the current root runtime.
 * @returns The unreleased node history, or undefined outside OnChange. */
export const readFieldNodeRevealBaseline = <Self extends FieldNodeRecord<Self>>(
  node: Self,
) =>
  isAutomaticValidation(node.rootNode.runtime.validationMode)
    ? node.__revealBaseline__
    : undefined;
