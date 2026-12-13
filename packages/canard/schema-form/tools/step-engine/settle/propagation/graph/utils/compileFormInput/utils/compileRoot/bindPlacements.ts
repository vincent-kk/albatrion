import type { Graph } from '../../../../../types/graph';
import { placeChild } from '../../../../../utils/readings/placeChild';
import { placeProjectedChild } from '../../../../../utils/readings/placeChild/placeProjectedChild';
import { placeSelectedChild } from '../../../../../utils/readings/placeChild/placeSelectedChild';
import { readView } from '../../../../../utils/readings/readView';
import { readProjectedView } from '../../../../../utils/readings/readView/readProjectedView';


/** Bind placement and path views to the options of the declaring coordinate. */
export function bindPlacements(graph: Graph): void {
  const placeByLayout = new Array<NonNullable<Graph['placeChild']>[number]>(graph.count).fill(placeChild);
  const views = new Array<NonNullable<Graph['readView']>[number]>(graph.count).fill(readView);
  for (const [local, project] of graph.trimmedOutputs ?? []) {
    placeByLayout[local] = placeProjectedChild.bind(undefined, project);
    views[local] = readProjectedView.bind(undefined, project);
  }
  graph.placeResolvedChild = placeByLayout;
  graph.placeChild = graph.selections ? placeByLayout.slice() : placeByLayout;
  for (const local of graph.selections?.keys() ?? []) graph.placeChild[local] = placeSelectedChild;
  graph.readView = views;
}
