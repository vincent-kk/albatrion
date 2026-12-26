import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import {
  EDGE_KIND_ITEM,
  EDGE_KIND_PREFIX,
  EDGE_KIND_PROPERTY,
} from '@/schema-form/core/engine/foundations/constants/edgeKind';

import { indexGroupMembers, readAddressedDeclarations } from '../../../../../compile';
import type {
  BlueprintNode,
  BlueprintGateEdge,
} from '../../../../../../structures/blueprint';
import type { ContributionInput, EdgeInput, LayoutInput } from '../../../../structures/contract/types/graphInput';
import type { BuildScope, ChildBinding, ParentBinding } from '../../types/buildScope';
import { buildContribution } from './buildContribution';
import { buildEdge } from './buildEdge';
import { buildMemberContributions } from './buildMemberContributions';
import { emptyReadonlySet } from '../../../../../../foundations/utils/emptyReadonlySet';

/**
 * Build the children of an occurrence bound through one edge: its named children and virtual groups, its tuple
 * positions and its repeated items. The layout of one declaration list is built once; a recursive reference
 * that reaches the list again gets the same layout. Candidates of one name share one list of addressed
 * contributions, so a control reaching two candidates is one contribution; the list is held by name only when a
 * name can have several candidates (the template binds property candidates, or holds a virtual group whose name can
 * repeat a property's). A template that is a candidate of several positions is one edge, the first position's. A
 * repeated item edge serves every position past the tuple, and what the parent addresses to it is read at the first
 * such position.
 * @param scope - The build's caches
 * @param owner - The binding of the edge whose children are built
 * @returns The frozen layout
 */
export function buildLayout(scope: BuildScope, owner: ChildBinding): LayoutInput {
  const { node } = owner;
  if (node.kind === NODE_TYPE_VIRTUAL) return Object.freeze({ properties: EMPTY_ARRAY, prefix: EMPTY_ARRAY });
  const held = scope.layouts.get(owner.own);
  if (held) return held;
  node.materializeChildren?.();
  const parent: ParentBinding = { node, own: owner.own, members: indexGroupMembers(node.childEntries, owner.own) };
  const readLayout = (child: ChildBinding): LayoutInput => buildLayout(scope, child);
  const addressedTo = (child: ChildBinding, edge: BlueprintGateEdge): readonly ContributionInput[] => {
    const target = child.own[0];
    const declarations = target ? readAddressedDeclarations(parent.own, target, child.name, edge) : EMPTY_ARRAY;
    const controls = declarations.length === 0 ? EMPTY_ARRAY : declarations.map((declaration) =>
      buildContribution(scope, declaration, { node: child.node, host: { climbSteps: 1 }, perTarget: declaration.ownTypes !== undefined, actives: emptyReadonlySet, isOwn: false }));
    const members = edge === EDGE_KIND_PROPERTY ? buildMemberContributions(scope, parent, child) : EMPTY_ARRAY;
    return members.length === 0 ? controls : [...controls, ...members];
  };
  const byName = node.hasPropertyCandidates === true || hasVirtualEntry(node.childEntries)
    ? new Map<string, readonly ContributionInput[]>() : undefined;
  const properties = node.childEntries.map((entry) => {
    const child: ChildBinding = { name: entry.name, kind: entry.node.kind === NODE_TYPE_VIRTUAL ? NODE_TYPE_VIRTUAL : EDGE_KIND_PROPERTY, node: entry.node, entry, own: entry.declarations };
    const shared = byName?.get(entry.name);
    const addressed = shared ?? addressedTo(child, EDGE_KIND_PROPERTY);
    if (!shared) byName?.set(entry.name, addressed);
    return buildEdge(scope, child, addressed, readLayout);
  });
  let byCandidate: Map<BlueprintNode, EdgeInput> | undefined;
  const bindPosition = (candidates: readonly BlueprintNode[], name: string | number, position: number, kind: 'prefix' | 'item'): readonly EdgeInput[] => {
    const addressed = addressedTo({ name: position, kind, node: candidates[0], own: candidates[0].declarations }, kind);
    const edges = (byCandidate ??= new Map());
    return candidates.map((candidate) => {
      let edge = edges.get(candidate);
      if (!edge) edges.set(candidate, (edge = buildEdge(scope, { name, kind, node: candidate, host: node, own: candidate.declarations }, addressed, readLayout)));
      return edge;
    });
  };
  const prefix = (node.prefixItems ?? []).map((first, position) =>
    Object.freeze(bindPosition(node.prefixItemCandidates?.[position] ?? [first], position, position, EDGE_KIND_PREFIX)));
  const tail = node.itemCandidates ?? (node.item ? [node.item] : undefined);
  const items = tail && bindPosition(tail, $.Wildcard, prefix.length, EDGE_KIND_ITEM);
  const layout: LayoutInput = Object.freeze({
    properties: Object.freeze(properties),
    prefix: Object.freeze(prefix),
    ...(items && { items: Object.freeze(items) }),
  });
  scope.layouts.set(owner.own, layout);
  return layout;
}

/**
 * Tell whether a template holds a virtual group, whose name a property of the same template can also bear.
 * @param entries - The template's child entries
 * @returns Whether some entry binds a virtual group
 */
function hasVirtualEntry(entries: BlueprintNode['childEntries']): boolean {
  for (const entry of entries) if (entry.node.kind === NODE_TYPE_VIRTUAL) return true;
  return false;
}
