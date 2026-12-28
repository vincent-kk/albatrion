import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import {
  ARRAY,
  OBJECT,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../structures/graph/types/graph';
import { RECURSION_DEPTH_LIMIT } from '../../constants/structureLimit';

/**
 * Check depth along the loading layout. Names supplied only by a conditional fragment are raw data until it opens.
 * @param graph - The template at the supplied field.
 * @param local - The supplied field in that template.
 * @param depth - The absolute depth of the supplied field.
 * @param value - The supplied value.
 * @returns True as soon as one declared portion lies past the limit.
 */
export function exceedsDepth(
  graph: Graph,
  local: number,
  depth: number,
  value: unknown,
): boolean {
  if (value === undefined) return false;
  if (depth > RECURSION_DEPTH_LIMIT) return true;
  const region = graph.propertyRegions?.get(local);
  if (region) return exceedsDepth(region, 0, depth, value);
  if (graph.kind[local] === ARRAY && isArray(value)) {
    const { prefix, template } = graph;
    return value.some((item, position) => {
      const inner = prefix[local]?.[position] ?? template[local];
      return inner !== null && exceedsDepth(inner, 0, depth + 1, item);
    });
  }
  if (graph.kind[local] !== OBJECT || !isPlainObject(value)) return false;
  for (const [name, [first]] of graph.childByKey[local]!) {
    const child = graph.selections?.get(first)?.loading.field ?? first;
    if (
      child >= 0 &&
      exceedsDepth(graph, child, depth + 1, getOwnProperty(value, name))
    )
      return true;
  }
  return false;
}
