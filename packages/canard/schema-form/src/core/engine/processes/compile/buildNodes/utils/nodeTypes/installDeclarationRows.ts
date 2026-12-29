import { stableEquals } from '@winglet/common-utils/object';

import { NODE_TYPE_UNION } from '@/schema-form/constants/fieldNodeTypes';
import {
  NODE_PROPERTY_HAS_UNION_LAYOUT_CHILDREN,
  NODE_PROPERTY_STRATEGY_CAPABILITY,
} from '@/schema-form/core/engine/processes/compile/buildNodes/constants/nodeProperties';

import { foldAllowedTypes } from '../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import { readNodeType } from '../../../../../foundations/utils/nodeIdentity/readNodeType';
import type {
  BlueprintNode,
  StrategyCapability,
} from '../../../../../structures/blueprint';
import type { AnalysisContext, MutableNode } from '../../../types/analysis';
import { isNullOnlyType } from '../../../utils/allowedTypes/isNullOnlyType';
import { statesType } from '../declarations/recordAlternatives/statesType';
import { hasUnionChildren } from './hasUnionChildren';
import { readStrategyCapability } from './readStrategyCapability';
import { readTemplateStrategyCapability } from './readTemplateStrategyCapability';
import { validateIntrinsicTerminalOptions } from './validateIntrinsicTerminalOptions';

/**
 * Bind behavior variants to their storage template during blueprint construction.
 * @param context - Construction policy for checking intrinsic options.
 * @param node - Shared template, whose lazy child topology all variants read.
 * @param bindsUnionChildren - Whether the canonical row supports container routes.
 */
export function installDeclarationRows(
  context: AnalysisContext,
  node: MutableNode,
  bindsUnionChildren: boolean,
): void {
  let rows: Map<number, BlueprintNode> | undefined;
  // Every variant has the same declarations, so what it can publish depends on its kind and its layouts alone.
  const capabilities = new Map<string, StrategyCapability>();
  for (const declaration of node.declarations) {
    const { id, ownTypes, isValidationOnly } = declaration;
    // Null alone has no input. Where another declaration gives the slot a kind, the node keeps that one.
    if (isValidationOnly || ownTypes === undefined || isNullOnlyType(ownTypes))
      continue;
    // Implied kinds that a type which always applies has none of give no input for any value.
    if (!statesType(declaration) && !sharesKind(ownTypes, node.schemaType))
      continue;
    const row = readNodeType(ownTypes);
    const hasUnionLayoutChildren =
      row.kind === NODE_TYPE_UNION
        ? hasUnionChildren(ownTypes, node.declarations, declaration)
        : undefined;
    if (
      hasUnionLayoutChildren === node.hasUnionLayoutChildren &&
      row.kind === node.kind &&
      row.isNullable === node.isNullable &&
      stableEquals(row.schemaType, node.schemaType)
    )
      continue;
    const bindsChildren =
      row.kind === NODE_TYPE_UNION &&
      hasUnionChildren(ownTypes, node.declarations);
    if (row.kind !== node.kind || bindsChildren !== bindsUnionChildren)
      validateIntrinsicTerminalOptions(
        context,
        row.kind,
        node.declarations,
        bindsChildren,
      );
    const proven = row.kind + ' ' + hasUnionLayoutChildren;
    const strategyCapability =
      capabilities.get(proven) ??
      readStrategyCapability({
        kind: row.kind,
        hasUnionLayoutChildren,
        declarations: node.declarations,
      }, context.declarationOwners);
    capabilities.set(proven, strategyCapability);
    const variant: BlueprintNode = Object.assign(Object.create(node), row, {
      strategyCapability,
    });
    Object.defineProperty(variant, NODE_PROPERTY_STRATEGY_CAPABILITY, {
      enumerable: false,
    });
    Object.defineProperty(variant, NODE_PROPERTY_HAS_UNION_LAYOUT_CHILDREN, {
      value: hasUnionLayoutChildren,
    });
    (rows ??= new Map()).set(id, Object.freeze(variant));
  }
  if (rows) {
    Object.defineProperty(node, 'declarationRows', { value: rows });
    node.strategyCapability = readTemplateStrategyCapability(node, rows);
  }
}

/** Tell whether two lists of types have a kind other than null in common, or hold null alone both. */
const sharesKind = (
  left: BlueprintNode['schemaType'],
  right: BlueprintNode['schemaType'],
): boolean => (foldAllowedTypes(left) & foldAllowedTypes(right)) !== 0;
