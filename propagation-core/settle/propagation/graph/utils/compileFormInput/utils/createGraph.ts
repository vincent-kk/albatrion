import type { Graph } from '../../../../types/graph';

/**
 * Create the empty graph of a form (level 0, no enclosing graph), ready for occurrences to be added.
 * @returns A graph with no occurrence; `finalize` fills readers, ranks and loops once every occurrence is bound.
 */
export function createGraph(): Graph {
  return {
    count: 0, pointer: [], parent: [], key: [], kind: [], depth: [], maxDepth: 0, children: [], slot: [],
    childByKey: [], byPointer: new Map(), defaults: [], groupDefault: [], formula: [], reads: [], readers: [],
    rank: [], flagOf: [], owner: [], ownGate: [], branchGates: [], gated: [], contextSlots: [], level: 0,
    template: [], externals: [], outer: null, view: [], loopOf: [], loops: [], twinsBefore: [], twinsAfter: [],
    members: [], groups: [], unset: [], inactiveValue: [], hasInactiveValue: [], accept: [], ntype: [],
    inject: [], produced: [], memberGroups: [], prefix: [], xmember: [],
  };
}
