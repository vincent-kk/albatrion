import type { ContributionInput, EdgeInput, LayoutInput } from '../../../types/engineContract/formInput';
import type { BuildScope, ChildBinding, ParentBinding } from '../../types/buildScope';
import { edgeSources } from '../sources/edgeSources';
import { compareAuthoredOrder } from './compareAuthoredOrder';
import { describeContribution } from './describeContribution';
import { describeShape } from './describeShape';
import { hasTypeEffect } from './hasTypeEffect';
import { readHolder } from './readHolder';

/** Second-level key of the root edge, which has no parent declarations. */
const ROOT_PARENT = Object.freeze({});

/**
 * Describe the edge that binds a child under its parent, once per pair (child entry or item template, the parent's
 * own declaration list): a recursive reference meets its own pair again, so the graph stays finite. Its
 * contributions are the child's own declarations (validation-only ones left out) and what its parent addresses
 * to it, in total order; its layout is read on first demand.
 * @param scope - The build's caches
 * @param child - The child's binding
 * @param parent - The parent's binding; absent for the root
 * @param addressed - Controls and group elements the parent addresses to every candidate of this name
 * @param readLayout - Describes the children of an occurrence bound through a child binding
 * @returns The frozen edge
 */
export function describeEdge(
  scope: BuildScope,
  child: ChildBinding,
  parent: ParentBinding | undefined,
  addressed: readonly ContributionInput[],
  readLayout: (child: ChildBinding) => LayoutInput,
): EdgeInput {
  const first = child.entry ?? child.node;
  let byParent = scope.edges.get(first);
  if (!byParent) scope.edges.set(first, (byParent = new WeakMap()));
  const held = byParent.get(parent?.own ?? ROOT_PARENT);
  if (held) return held;
  const { node, own } = child;
  const typeAnchor = own.find(({ role, context, gates }) => role === 'declaration' && context === 'conjunction' && gates.length === 0)?.ownTypes;
  const contributions = own
    .filter(({ isValidationOnly }) => !isValidationOnly)
    .map((declaration) => describeContribution(scope, declaration, {
      node, host: { climbSteps: 0 }, perTarget: hasTypeEffect(declaration.schema, declaration.ownTypes, typeAnchor), isOwn: true,
    }))
    .concat(addressed)
    .sort(compareAuthoredOrder);
  const holder = readHolder(scope.blueprint.schema, own, node.schemaPath, child.entry !== undefined);
  let layout: LayoutInput | undefined;
  const edge: EdgeInput = Object.freeze({
    name: child.name,
    kind: child.kind,
    shape: describeShape(node),
    contributions: Object.freeze(contributions),
    ...(node.kind === 'virtual' && node.fields && { members: node.fields }),
    ...(holder !== undefined && { holder }),
    layout: () => (layout ??= readLayout(child)),
  });
  edgeSources.set(edge, { node, blueprint: scope.blueprint, ...(child.entry && { entry: child.entry }) });
  byParent.set(parent?.own ?? ROOT_PARENT, edge);
  return edge;
}
