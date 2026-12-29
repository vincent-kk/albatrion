import {
  NODE_PROPERTY_HAS_UNION_LAYOUT_CHILDREN,
  NODE_PROPERTY_STRATEGY_CAPABILITY,
} from '@/schema-form/core/engine/processes/compile/buildNodes/constants/nodeProperties';

import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import { copyDeclarationEvidence } from '../../../../../structures/blueprint/utils/declarations/copyDeclarationEvidence';
import type { AnalysisContext, MutableNode } from '../../../types/analysis';
import { collectFieldActiveGates } from '../gates/collectFieldActiveGates';
import { carryDeclarationRows } from '../nodeTypes/carryDeclarationRows';
import { deferNodeChildren } from './deferNodeChildren';

/**
 * Make a published template again for declarations that stand under other conditions or in another order. Its children
 * are built when a reader asks for them, from what the given declarations carry, and shared with every use whose
 * declarations come out the same.
 * @param context - Tables of the published blueprint; gains the template, which every reader finds by its id.
 * @param node - The template whose place, kind and strategy the new one keeps, also those each declaration gives alone.
 * @param declarations - Its declarations with the gates their children inherit and the ranks that order them.
 * @param populate - Constructor that fills one draft layout.
 * @returns The new template, with a deferred child layout.
 */
export function rebindNode(
  context: AnalysisContext,
  node: MutableNode,
  declarations: readonly PropertyDeclaration[],
  populate: (draft: MutableNode) => void,
): MutableNode {
  const rebound: MutableNode = {
    id: context.nodes.length,
    path: node.path,
    schemaPath: node.schemaPath,
    kind: node.kind,
    schemaType: node.schemaType,
    isNullable: node.isNullable,
    strategyCapability: node.strategyCapability,
    declarations: declarations.map(bindFieldGates),
    childEntries: [],
  };
  Object.defineProperties(rebound, {
    [NODE_PROPERTY_STRATEGY_CAPABILITY]: { enumerable: false },
    [NODE_PROPERTY_HAS_UNION_LAYOUT_CHILDREN]: {
      value: node.hasUnionLayoutChildren,
    },
    authoredTypes: { value: node.authoredTypes },
  });
  carryDeclarationRows(node, rebound);
  context.nodes.push(rebound);
  deferNodeChildren(context, rebound, populate);
  return rebound;
}

/** Bind the conditions a declaration states for single children to the conditions it stands under itself. */
function bindFieldGates(declaration: PropertyDeclaration): PropertyDeclaration {
  const childActiveGates = collectFieldActiveGates(declaration);
  if (!childActiveGates) return declaration;
  const bound = { ...declaration, childActiveGates };
  copyDeclarationEvidence(declaration, bound);
  return bound;
}
