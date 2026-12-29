import type { Graph } from '../../../../../structures/graph/types/graph';
import { markSource } from '../../../../settle';

/**
 * Create the empty graph of a form (no enclosing graph), ready for occurrences to be added.
 * @returns A graph with no occurrence; `finalize` fills readers, condition ranks and produced marks once every occurrence is bound.
 */
export function createGraph(): Graph {
  return {
    depthLimit: Infinity,
    count: 0,
    pointer: [],
    parent: [],
    key: [],
    kind: [],
    depth: [],
    children: [],
    slot: [],
    childByKey: [],
    defaults: [],
    formula: [],
    formulaSites: [],
    reads: [],
    readers: [],
    copyObject: undefined,
    copyArrayAt: undefined,
    placeChild: undefined,
    installValue: undefined,
    readAccepted: undefined,
    markSource,
    gatePrerequisites: new Map(),
    readConsumed: undefined,
    evaluate: undefined,
    rank: [],
    flagOf: [],
    owner: [],
    ownGate: [],
    gated: [],
    contextSlots: [],
    stride: 0,
    template: [],
    externals: [],
    twinsBefore: [],
    twinsAfter: [],
    members: [],
    groups: [],
    accept: [],
    ntype: [],
    produced: [],
    memberGroups: [],
    prefix: [],
    position: [],
  };
}
