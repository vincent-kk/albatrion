import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { mergeSelectedSchema } from '../../../../../compile';
import { hasTypeEffect, readHolder } from '../../../../../../structures/blueprint';
import type { ContributionInput, EdgeInput, LayoutInput } from '../../../../structures/contract/types/graphInput';
import type { BuildScope, ChildBinding } from '../../types/buildScope';
import { readOwnDeclarations } from '../../../../structures/contract/utils/declarations/readOwnDeclarations';
import { compareAuthoredOrder } from './compareAuthoredOrder';
import { buildContribution } from './buildContribution';
import { buildShape } from './buildShape';
import { collectFieldActives } from './collectFieldActives';

/**
 * Build the edge that binds a child under its parent. The caller builds it once per pair (child entry or item
 * template, the parent's own declaration list): the layout of a declaration list is built once, so a recursive
 * reference meets its pair's edge again. Its contributions are the child's own declarations (validation-only ones
 * left out) and what its parent addresses to it, in total order; its layout is read on first demand. When no
 * contribution carries a gate, the merge of its schema facets is made here, once, and kept on the edge.
 * @param scope - The build's caches
 * @param child - The child's binding
 * @param addressed - Controls and group elements the parent addresses to every candidate of this name
 * @param readLayout - Builds the children of an occurrence bound through a child binding
 * @returns The frozen edge
 */
export function buildEdge(
  scope: BuildScope,
  child: ChildBinding,
  addressed: readonly ContributionInput[],
  readLayout: (child: ChildBinding) => LayoutInput,
): EdgeInput {
  const { node, own } = child;
  const typeAnchor = own.find(({ role, context, gates }) => role === DECLARATION_ROLE_DECLARATION && context === DECLARATION_CONTEXT_CONJUNCTION && gates.length === 0)?.ownTypes;
  const actives = collectFieldActives(own);
  const contributions = own
    .filter(({ isValidationOnly }) => !isValidationOnly)
    .map((declaration) => buildContribution(scope, declaration, {
      node, host: { climbSteps: 0 }, perTarget: hasTypeEffect(declaration.schema, declaration.ownTypes, typeAnchor), actives, isOwn: true,
    }))
    .concat(addressed)
    .sort(compareAuthoredOrder);
  const holder = readHolder(scope.blueprint.schema, own, node.schemaPath, child.entry !== undefined);
  const isConstant = contributions.every(({ gates }) => gates.length === 0);
  let layout: LayoutInput | undefined;
  return Object.freeze({
    authored: Object.freeze({
      node,
      blueprint: scope.blueprint,
      ...(child.entry && { entry: child.entry }),
      ...(child.host && { host: child.host }),
      ...(isConstant && { schema: mergeSelectedSchema(node, scope.blueprint.isAtomic, readOwnDeclarations(contributions), true) }),
    }),
    name: child.name,
    kind: child.kind,
    shape: buildShape(node),
    contributions: Object.freeze(contributions),
    ...(node.kind === NODE_TYPE_VIRTUAL && node.fields && { members: node.fields }),
    ...(holder !== undefined && { holder }),
    layout: () => (layout ??= readLayout(child)),
  });
}
