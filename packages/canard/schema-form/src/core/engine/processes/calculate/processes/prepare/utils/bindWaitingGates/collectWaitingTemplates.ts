import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import type { Graph } from '../../../../structures/graph/types/graph';

/** The template bound by one child route on its containing graph. */
interface WaitingTemplate {
  readonly host: number;
  readonly child: Graph;
}

/**
 * Collect the declared connections over which waiting gates can cross template boundaries.
 * @param graph - The template holding the child routes.
 * @returns The host and template of each declared connection.
 */
export function collectWaitingTemplates(graph: Graph): WaitingTemplate[] {
  const links: WaitingTemplate[] = [];
  for (let host = 0; host < graph.count; host++) {
    const tail = graph.template[host];
    if (tail) links.push({ host, child: tail });
    for (const child of graph.prefix[host] ?? EMPTY_LIST) links.push({ host, child });
  }
  for (const [host, child] of graph.propertyRegions ?? EMPTY_LIST) links.push({ host, child });
  return links;
}
