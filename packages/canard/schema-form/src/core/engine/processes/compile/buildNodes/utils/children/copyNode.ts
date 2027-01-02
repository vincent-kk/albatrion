import {
  NODE_PROPERTY_HAS_UNION_LAYOUT_CHILDREN,
  NODE_PROPERTY_STRATEGY_CAPABILITY,
} from '@/schema-form/core/engine/processes/compile/buildNodes/constants/nodeProperties';

import {
  type PropertyDeclaration,
  copyDeclarationEvidence,
} from '../../../../../structures/blueprint';
import type { AnalysisContext, MutableNode } from '../../../types/analysis';
import { collectFieldActiveGates } from '../gates/collectFieldActiveGates';
import { carryDeclarationRows } from '../nodeTypes/carryDeclarationRows';

/**
 * Add a copy of a template for other declarations of the same slot. It has no layout yet.
 * @param context - Tables of the blueprint; gains the copy, which every reader finds by its id.
 * @param node - The template whose place, kind and strategy the copy keeps, also those each declaration gives alone.
 * @param declarations - Its declarations with the gates their children inherit and the ranks that order them.
 * @returns The copy.
 */
export function copyNode(
  context: AnalysisContext,
  node: MutableNode,
  declarations: readonly PropertyDeclaration[],
): MutableNode {
  const bound = declarations.map(bindFieldGates);
  const copy: MutableNode = {
    id: context.nodes.length,
    path: node.path,
    schemaPath: node.schemaPath,
    kind: node.kind,
    schemaType: node.schemaType,
    isNullable: node.isNullable,
    strategyCapability: node.strategyCapability,
    declarations:
      process.env.NODE_ENV !== 'production' ? Object.freeze(bound) : bound,
    childEntries: [],
  };
  Object.defineProperties(copy, {
    [NODE_PROPERTY_STRATEGY_CAPABILITY]: { enumerable: false },
    [NODE_PROPERTY_HAS_UNION_LAYOUT_CHILDREN]: {
      value: node.hasUnionLayoutChildren,
    },
    authoredTypes: { value: node.authoredTypes },
    staticTypes: { value: node.staticTypes },
    kindGivers: { value: node.kindGivers },
  });
  carryDeclarationRows(node, copy);
  context.nodes.push(copy);
  return copy;
}

/** Bind the conditions a declaration states for single children to the conditions it stands under itself. */
function bindFieldGates(declaration: PropertyDeclaration): PropertyDeclaration {
  const childActiveGates = collectFieldActiveGates(declaration);
  if (!childActiveGates) return declaration;
  const bound = { ...declaration, childActiveGates };
  copyDeclarationEvidence(declaration, bound);
  return bound;
}
