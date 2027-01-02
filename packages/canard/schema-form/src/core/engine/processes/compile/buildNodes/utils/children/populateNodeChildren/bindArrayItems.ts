import { map as mapArray } from '@winglet/common-utils/array';

import type { Fn } from '@aileron/declare';

import {
  PointerOperator,
  appendSegment,
  joinPointer,
  parsePointerSegments,
} from '@/schema-form/helpers/jsonPointer';

import {
  BOUND_RANKS,
  type BoundRanks,
} from '../../../../../../foundations/utils/ranks/boundRanks';
import type {
  AnalysisContext,
  MutableNode,
  SchemaInput,
} from '../../../../types/analysis';
import { readBoundRanks } from '../readBoundRanks';

/**
 * Build the item template and the positional templates of an array.
 * @param context - Root-local graph and declaration state
 * @param node - Registered template whose item lists are filled, and frozen in development
 * @param itemInputs - Contributions to every item without a position of its own
 * @param tuples - Contributions to each position
 * @param build - Owner's recursive template constructor
 */
export const bindArrayItems = (
  context: AnalysisContext,
  node: MutableNode,
  itemInputs: readonly SchemaInput[],
  tuples: ReadonlyMap<number, readonly SchemaInput[]>,
  build: Fn<
    [context: AnalysisContext, inputs: readonly SchemaInput[], path: string],
    MutableNode[]
  >,
): void => {
  let item: BoundRanks | undefined;
  let prefix: (BoundRanks | undefined)[] | undefined;
  if (itemInputs.length) {
    const itemPath = joinPointer([
      ...parsePointerSegments(node.path),
      PointerOperator.Wildcard,
    ]);
    const candidates = build(context, itemInputs, itemPath);
    node.item = candidates[0];
    item = readBoundRanks(context, candidates, itemInputs);
    if (candidates.length > 1) node.itemCandidates = candidates;
  }

  if (tuples.size) {
    const positions = [...tuples].sort(([left], [right]) => left - right);
    const candidates = mapArray(positions, ([index, inputs]) =>
      inputs.length
        ? build(context, inputs, appendSegment(node.path, index))
        : [],
    );
    node.prefixItems = mapArray(
      candidates,
      (items): MutableNode | undefined => items[0],
    );
    let hasPrefixCandidates = false;
    for (let index = 0, count = candidates.length; index < count; index++) {
      const items = candidates[index];
      if (items.length > 1) hasPrefixCandidates = true;
      const ranks = readBoundRanks(context, items, positions[index][1]);
      if (ranks) (prefix ??= new Array(count))[index] = ranks;
    }
    if (hasPrefixCandidates) node.prefixItemCandidates = candidates;
  }
  if (item || prefix) node[BOUND_RANKS] = { item, prefix };
  if (process.env.NODE_ENV !== 'production') {
    if (node.itemCandidates) Object.freeze(node.itemCandidates);
    if (node.prefixItemCandidates) {
      for (const candidates of node.prefixItemCandidates)
        Object.freeze(candidates);
      Object.freeze(node.prefixItemCandidates);
    }
    if (node.prefixItems) Object.freeze(node.prefixItems);
  }
};
