import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_CONTEXT_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import {
  EVIDENCE_KEY_BRANCH,
  EVIDENCE_KEY_OPENS,
} from '@/schema-form/core/engine/foundations/constants/declarationEvidence';

import { belongsToShape, type PropertyDeclaration } from '../../../../../structures/blueprint';
import type { resolveNodeTypes } from '../nodeTypes/resolveNodeTypes';

/**
 * Take one kind's contributions into its template. What they say is settled before (`settleEvidence`).
 * @param group - Contributions sharing the template's kinds
 * @param isLeaf - Whether the template binds no children, so a union branch that nothing chooses only validates it
 * @returns The template's declarations, frozen in development, and those of them that always apply or are gated
 */
export const ownDeclarations = (
  group: ReturnType<typeof resolveNodeTypes>[number],
  isLeaf: boolean,
): {
  ownedDeclarations: PropertyDeclaration[];
  conjunctions: PropertyDeclaration[];
} => {
  const ownedDeclarations = new Array<PropertyDeclaration>(
    group.declarations.length,
  );
  const conjunctions: PropertyDeclaration[] = [];
  for (let item = 0; item < group.declarations.length; item++) {
    const declaration = group.declarations[item];
    const owned =
      !belongsToShape(declaration) &&
      declaration.context === DECLARATION_CONTEXT_DECLARATION &&
      isLeaf
        ? {
            ...declaration,
            gates: [...declaration.gates],
            order: [...declaration.order],
            isValidationOnly: true,
          }
        : declaration;
    // What it opens still tells which pieces lie in it and whether they give children, though nothing else of it takes part.
    if (owned !== declaration && declaration.opens)
      Object.defineProperty(owned, EVIDENCE_KEY_OPENS, {
        value: declaration.opens,
      });
    if (owned !== declaration && declaration.branch)
      Object.defineProperty(owned, EVIDENCE_KEY_BRANCH, {
        value: declaration.branch,
      });
    if (process.env.NODE_ENV !== 'production') {
      Object.freeze(declaration);
      if (owned !== declaration) {
        Object.freeze(owned.order);
        Object.freeze(owned.gates);
        Object.freeze(owned);
      }
    }
    ownedDeclarations[item] = owned;
    if (owned.context === DECLARATION_CONTEXT_CONJUNCTION) conjunctions.push(owned);
  }
  return { ownedDeclarations, conjunctions };
};
