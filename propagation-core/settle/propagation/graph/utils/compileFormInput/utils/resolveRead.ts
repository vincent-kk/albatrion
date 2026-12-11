import type { Graph } from '../../../../types/graph';
import type { ReadInput } from '../../../../../types/engineContract/formInput';

/**
 * Resolve one argument of an expression to the occurrence it reads: the context occurrence, or the field reached from
 * the root (`fromRoot`) or from the host by climbing `climbSteps` parents and descending `steps` names.
 * @param g - The graph whose fields are compiled.
 * @param read - The argument.
 * @param host - The occurrence the rule evaluates at.
 * @param contextSlot - The occurrence of the whole form context.
 * @returns The occurrence, or -1 when the address holds no field of the graph.
 */
export function resolveRead(g: Graph, read: ReadInput, host: number, contextSlot: number): number {
  if ('context' in read) return contextSlot;
  let at = 'fromRoot' in read ? 0 : host;
  if ('climbSteps' in read) for (let i = 0; i < read.climbSteps && at >= 0; i++) at = g.parent[at];
  for (const step of read.steps) {
    if (at < 0 || typeof step !== 'string') return -1;
    at = g.childByKey[at]?.get(step)?.[0] ?? -1;
  }
  return at;
}
