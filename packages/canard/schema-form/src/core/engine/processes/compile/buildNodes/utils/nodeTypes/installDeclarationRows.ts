import { stableEquals } from '@winglet/common-utils/object';

import { NODE_TYPE_UNION } from '@/schema-form/constants/fieldNodeTypes';
import {
  NODE_PROPERTY_HAS_UNION_LAYOUT_CHILDREN,
  NODE_PROPERTY_STRATEGY_CAPABILITY,
} from '@/schema-form/core/engine/processes/compile/buildNodes/constants/nodeProperties';

import { readNodeType } from '../../../../../foundations/utils/nodeIdentity/readNodeType';
import type { AnalysisContext, MutableNode } from '../../../types/analysis';
import type { BlueprintNode } from '../../../../../structures/blueprint';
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
  for (const declaration of node.declarations) {
    const { id, ownTypes, isValidationOnly } = declaration;
    if (isValidationOnly || ownTypes === undefined) continue;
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
      row.kind === NODE_TYPE_UNION && hasUnionChildren(ownTypes, node.declarations);
    if (row.kind !== node.kind || bindsChildren !== bindsUnionChildren)
      validateIntrinsicTerminalOptions(
        context,
        row.kind,
        node.declarations,
        bindsChildren,
      );
    const variant: BlueprintNode = Object.assign(Object.create(node), row, {
      strategyCapability: readStrategyCapability({
        kind: row.kind,
        hasUnionLayoutChildren,
        declarations: node.declarations,
      }),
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
