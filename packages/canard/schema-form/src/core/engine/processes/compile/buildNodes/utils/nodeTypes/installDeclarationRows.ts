import { stableEquals } from '@winglet/common-utils/object';

import { NODE_TYPE_UNION } from '@/schema-form/constants/fieldNodeTypes';
import {
  NODE_PROPERTY_HAS_UNION_LAYOUT_CHILDREN,
  NODE_PROPERTY_STRATEGY_CAPABILITY,
} from '@/schema-form/core/engine/processes/compile/buildNodes/constants/nodeProperties';

import { cutToContainer } from '../../../../../foundations/utils/nodeIdentity/cutToContainer';
import { readNodeType } from '../../../../../foundations/utils/nodeIdentity/readNodeType';
import type {
  BlueprintNode,
  StrategyCapability,
} from '../../../../../structures/blueprint';
import type { AnalysisContext, MutableNode } from '../../../types/analysis';
import { isNullOnlyType } from '../../../utils/allowedTypes/isNullOnlyType';
import { hasUnionChildren } from './hasUnionChildren';
import { readStrategyCapability } from './readStrategyCapability';
import { readTemplateStrategyCapability } from './readTemplateStrategyCapability';
import { validateIntrinsicTerminalOptions } from './validateIntrinsicTerminalOptions';

/** Annotates the lazily created map; an argument-less `new Map()` would be `Map<any, any>`. */
type Capabilities = Map<string, StrategyCapability>;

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
  let capabilities: Capabilities | undefined;
  for (const declaration of node.declarations) {
    const { id, isValidationOnly } = declaration;
    const ownTypes = declaration.ownTypes && cutToContainer(declaration.ownTypes, node.authoredTypes);
    // Null alone has no input. Where another declaration gives the slot a kind, the node keeps that one, as beside a type of the other
    // container.
    if (isValidationOnly || !ownTypes?.length || isNullOnlyType(ownTypes))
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
      capabilities?.get(proven) ??
      readStrategyCapability({
        kind: row.kind,
        hasUnionLayoutChildren,
        declarations: node.declarations,
      }, context.declarationOwners);
    (capabilities ??= new Map()).set(proven, strategyCapability);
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
    node.strategyCapability = readTemplateStrategyCapability(context, node, rows);
  }
}
