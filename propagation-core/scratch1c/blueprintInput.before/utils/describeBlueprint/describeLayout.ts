import type { BlueprintNode, BlueprintGateEdge } from '../../../../blueprint';
import type { ContributionInput, EdgeInput, LayoutInput } from '../../../types/engineContract/formInput';
import type { BuildScope, ChildBinding, ParentBinding } from '../../types/buildScope';
import { describeContribution } from './describeContribution';
import { describeEdge } from './describeEdge';
import { describeMemberContributions } from './describeMemberContributions';
import { indexGroupMembers } from './indexGroupMembers';
import { readAddressedDeclarations } from './readAddressedDeclarations';

/** Name of the edge shared by every repeated array position. */
const ITEM_NAME = '*';

/**
 * Describe the children of an occurrence bound through one edge: its named children and virtual groups, its tuple
 * positions and its repeated items. Candidates of one name share one list of addressed contributions, so a
 * control reaching two candidates is one contribution. A repeated item edge serves every position past the tuple,
 * and what the parent addresses to it is read at the first such position.
 * @param scope - The build's caches
 * @param owner - The binding of the edge whose children are described
 * @returns The frozen layout
 */
export function describeLayout(scope: BuildScope, owner: ChildBinding): LayoutInput {
  const { node } = owner;
  if (node.kind === 'virtual') return Object.freeze({ properties: Object.freeze([]), prefix: Object.freeze([]) });
  node.materializeChildren?.();
  const parent: ParentBinding = { node, own: owner.own, members: indexGroupMembers(node.childEntries, owner.own) };
  const readLayout = (child: ChildBinding): LayoutInput => describeLayout(scope, child);
  const shared = new Map<string, readonly ContributionInput[]>();
  const addressedTo = (child: ChildBinding, edge: BlueprintGateEdge): readonly ContributionInput[] => {
    const key = `${edge}:${child.name}`;
    const held = shared.get(key);
    if (held) return held;
    const target = child.own[0];
    const controls = target ? readAddressedDeclarations(parent.own, target, child.name, edge).map((declaration) =>
      describeContribution(scope, declaration, { node: child.node, host: { climbSteps: 1 }, perTarget: declaration.ownTypes !== undefined, isOwn: false })) : [];
    const list = edge === 'property' ? [...controls, ...describeMemberContributions(scope, parent, child)] : controls;
    shared.set(key, list);
    return list;
  };
  const bindPosition = (candidate: BlueprintNode, name: string | number, position: number, kind: 'prefix' | 'item'): EdgeInput => {
    const child: ChildBinding = { name, kind, node: candidate, own: candidate.declarations };
    return describeEdge(scope, child, parent, addressedTo({ ...child, name: position }, kind), readLayout);
  };
  const properties = node.childEntries.map((entry) => {
    const child: ChildBinding = { name: entry.name, kind: entry.node.kind === 'virtual' ? 'virtual' : 'property', node: entry.node, entry, own: entry.declarations };
    return describeEdge(scope, child, parent, addressedTo(child, 'property'), readLayout);
  });
  const prefix = (node.prefixItems ?? []).map((first, position) =>
    Object.freeze((node.prefixItemCandidates?.[position] ?? [first]).map((candidate) => bindPosition(candidate, position, position, 'prefix'))));
  const tail = node.itemCandidates ?? (node.item ? [node.item] : undefined);
  const items = tail?.map((candidate) => bindPosition(candidate, ITEM_NAME, prefix.length, 'item'));
  return Object.freeze({
    properties: Object.freeze(properties),
    prefix: Object.freeze(prefix),
    ...(items && { items: Object.freeze(items) }),
  });
}
