import { isArray } from '@winglet/common-utils/filter';

import { ARRAY, OBJECT } from '../../constants/occurrenceKinds';
import { SUPPLIED_RECURSIVE_DEPTH } from '../../constants/suppliedRecursiveDepth';
import type { Graph } from '../../types/graph';
import type { ReactionPath } from '../../types/reactionLineage';
import { isRecord } from '../values/isRecord';
import { readOwnKey } from '../values/readOwnKey';
import { setOwnKey } from '../values/setOwnKey';
import { boundList } from './boundRecursiveInput/utils/boundList';

/** The original input or its admitted prefix, with the first removed relative address. */
type Prefix = { value: unknown; refused?: ReactionPath };

/**
 * Walk supplied data and its finite authored graph together, retaining undeclared payloads (MODEL 529).
 * @param graph - The template at the supplied field.
 * @param local - The supplied field in that template.
 * @param depth - The supplied field's absolute depth.
 * @param value - Private input value; unchanged portions retain their identities.
 * @returns The admitted prefix and the first truncated address relative to the supplied field.
 */
export function boundRecursiveInput(graph: Graph, local: number, depth: number, value: unknown): Prefix {
  if (value === undefined) return { value };
  if (depth > SUPPLIED_RECURSIVE_DEPTH) return { value: undefined, refused: [] };
  const region = graph.propertyRegions?.get(local);
  if (region) return boundRecursiveInput(region, 0, depth, value);
  if (graph.kind[local] === ARRAY && isArray(value)) return boundList(boundRecursiveInput, graph, local, depth, value);
  if (graph.kind[local] !== OBJECT || !isRecord(value)) return { value };
  let bounded: Record<string, unknown> | undefined;
  let refused: ReactionPath | undefined;
  for (const [name, [child]] of graph.childByKey[local]!) {
    const part = boundRecursiveInput(graph, child, depth + 1, readOwnKey(value, name));
    if (part.refused === undefined) continue;
    refused ??= [name, ...part.refused];
    bounded ??= { ...value };
    if (part.value === undefined) delete bounded[name];
    else setOwnKey(bounded, name, part.value);
  }
  return { value: bounded ?? value, refused };
}
