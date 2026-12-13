import { markSource } from '../../../../utils/cells/markSource';
import type { Graph } from '../../../../types/graph';

/**
 * Create the empty graph of a form (level 0, no enclosing graph), ready for occurrences to be added.
 * @returns A graph with no occurrence; `finalize` fills readers, ranks and loops once every occurrence is bound.
 */
export function createGraph(): Graph {
  return {
    count: 0, pointer: [], parent: [], key: [], kind: [], depth: [], children: [], slot: [],
    childByKey: [], byPointer: new Map(), defaults: [], defaultFields: null, groupDefault: [], formula: [], reads: [], readers: [],
    copyObject: undefined, copyArrayAt: undefined,
    placeChild: undefined, placeResolvedChild: undefined, readView: undefined, installValue: undefined, readAccepted: undefined,
    markSource, gatePrerequisites: new Map(), readConsumed: undefined, evaluate: undefined,
    rank: [], flagOf: [], owner: [], ownGate: [], branchGates: [], gated: [], contextSlots: [], level: 0,
    template: [], externals: [], view: [], loopOf: [], loops: [], twinsBefore: [], twinsAfter: [],
    members: [], groups: [], unset: [], inactiveValue: [], hasInactiveValue: [], accept: [], ntype: [],
    inject: [], produced: [], memberGroups: [], prefix: [], xmember: [], position: [],
  };
}
