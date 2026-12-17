import type { FieldNodeRecord } from '../../../../structures/record';
import { ValidationMode } from '../../../../foundations/types/state';

/** Read a node's unreleased eligibility history.
 * @param node - Occurrence sharing the current root runtime.
 * @returns The unreleased node history, or undefined outside OnChange. */
export const readFieldNodeRevealBaseline = <Self extends FieldNodeRecord<Self>>(
  node: Self,
) =>
  (node.rootNode.runtime.validationMode ?? ValidationMode.None) &
  ValidationMode.OnChange
    ? node.__revealBaseline__
    : undefined;
