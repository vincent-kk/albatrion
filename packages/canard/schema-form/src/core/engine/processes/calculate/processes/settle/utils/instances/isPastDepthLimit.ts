import type { State } from '../../../../structures/state/types/state';
import { RECURSION_DEPTH_LIMIT } from '../../constants/structureLimit';

/**
 * Tell whether an address lies deeper than a form that refers to itself may show a field. Every place that asks for the
 * depth limit asks here.
 * @param state - The form.
 * @param id - An occurrence at the address.
 */
export const isPastDepthLimit = (
  { graph, depth }: Pick<State, 'graph' | 'depth'>,
  id: number,
): boolean =>
  graph.hasRecursiveLayout === true && depth[id] > RECURSION_DEPTH_LIMIT;
