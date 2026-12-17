import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import { installLayout, installValue } from '../../../../../propagation';
import { readAccepted } from '../../../../../../structures/state/utils/readings/readAccepted';
import { readSelectedAccepted } from '../../../../../../structures/state/utils/readings/readAccepted/readSelectedAccepted';


/** Bind source installation and acceptance to the coordinate's declared storage. */
export function bindStorage(graph: Graph, hasCalculatedExtents: boolean): void {
  const install = new Array<NonNullable<Graph['installValue']>[number]>(graph.count).fill(installValue);
  const accept = new Array<NonNullable<Graph['readAccepted']>[number]>(graph.count).fill(readAccepted);
  for (const local of graph.selections?.keys() ?? []) {
    install[local] = installLayout;
    accept[local] = readSelectedAccepted;
  }
  for (const [local, route] of graph.sourceRoutes ?? []) if (route.isMixed) install[local] = installLayout;
  for (const local of graph.propertyRegions?.keys() ?? []) install[local] = installLayout;
  if (hasCalculatedExtents) for (let local = 0; local < graph.count; local++)
    if (graph.kind[local] === ARRAY) install[local] = installLayout;
  graph.installValue = install;
  graph.readAccepted = accept;
}
