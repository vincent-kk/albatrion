import type { Graph } from '../../../structures/graph/types/graph';
import { EMPTY_LIST } from '../../../structures/state/constants/empty';
import { readWaitingGateChain } from './bindWaitingGates/readWaitingGateChain';
import { collectWaitingTemplates } from './bindWaitingGates/collectWaitingTemplates';

/**
 * Bind locally reachable waiting gates and mark the templates that can inherit gates from an enclosing instance (MODEL 253).
 * @param root - The completed rule and layout columns of a form.
 */
export function bindWaitingGates(root: Graph): void {
  const graphs = new Set([root]);
  const nested = new Map<Graph, ReturnType<typeof collectWaitingTemplates>>();
  const inherited = new Set<Graph>();
  for (const graph of graphs) {
    bindLocalGates(root, graph);
    const links = collectWaitingTemplates(graph);
    nested.set(graph, links);
    for (const { host, child } of links) {
      graphs.add(child);
      if (graph.waitingGates?.get(host)?.read.length) inherited.add(child);
    }
  }
  for (const graph of inherited) {
    graph.hasOuterWaitingGates = true;
    for (const { child } of nested.get(graph) ?? EMPTY_LIST) inherited.add(child);
  }
}

/** Bind the gate chain of each field after binding its earlier template-local ancestors. */
function bindLocalGates(root: Graph, graph: Graph): void {
  for (let id = 0; id < graph.count; id++) {
    const chain = readWaitingGateChain(graph, id);
    if (chain) (graph.waitingGates ??= new Map()).set(id, chain);
    if (chain || (graph.groupDefault[id]?.[0] ?? -1) >= 0) root.hasWaitingGates = true;
  }
}
