import { ARRAY } from '../../../../../constants/occurrenceKinds';
import type { Graph } from '../../../../../types/graph';
import { installValue } from '../../../../../utils/install/installValue';
import { installLayout } from '../../../../../utils/install/installValue/installLayout';
import { readAccepted } from '../../../../../utils/readings/readAccepted';
import { readSelectedAccepted } from '../../../../../utils/readings/readAccepted/readSelectedAccepted';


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
