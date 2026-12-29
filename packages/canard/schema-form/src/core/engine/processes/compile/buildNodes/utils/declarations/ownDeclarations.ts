import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_CONTEXT_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { EVIDENCE_KEY_OPENS } from '@/schema-form/core/engine/foundations/constants/declarationEvidence';

import type { AnalysisContext } from '../../../types/analysis';
import { belongsToShape, type PropertyDeclaration } from '../../../../../structures/blueprint';
import { recordStrategyVote } from '../nodeTypes/recordStrategyVote';
import type { resolveNodeTypes } from '../nodeTypes/resolveNodeTypes';
import { dropExcludedKinds } from './ownDeclarations/dropExcludedKinds';

/**
 * Take one kind's contributions into its template, recording what each says about the node's strategy.
 * @param context - Construction state that records the votes
 * @param group - Contributions sharing the template's kinds
 * @param isLeaf - Whether the template binds no children, so a union branch that nothing chooses only validates it
 * @returns The template's declarations, frozen in development, and those of them that always apply or are gated
 */
export const ownDeclarations = (
  context: AnalysisContext,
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
    dropExcludedKinds(declaration, group.allowed);
    recordStrategyVote(context, declaration, group.allowed);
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
    // What it opens still tells which pieces lie in it, though nothing else of it takes part in the field.
    if (owned !== declaration && declaration.opens)
      Object.defineProperty(owned, EVIDENCE_KEY_OPENS, {
        value: declaration.opens,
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
