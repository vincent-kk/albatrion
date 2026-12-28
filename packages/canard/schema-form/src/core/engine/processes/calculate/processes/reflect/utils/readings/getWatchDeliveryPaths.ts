import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray } from '@winglet/common-utils/filter';

import type { FieldNodeRecord } from '../../../../../../structures/record';
import { readValidatedControls } from '../../../../../../foundations/utils/controls/readValidatedControls';
import { getStateDependencyPlan } from './getStateDependencyPlan';

/**
 * Resolve the final effective watch list against this live occurrence.
 * @param node - Live node whose effective schema declares watch paths
 * @returns Resolved paths, including the context sentinel when watched
 */
export const getWatchDeliveryPaths = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): readonly string[] => {
  const schema = node.__schema__.schema;
  const watch = readValidatedControls(schema)?.watch;
  if (!isArray(watch)) return EMPTY_ARRAY;
  const paths: string[] = [];
  for (const dependency of watch) {
    const plan = getStateDependencyPlan(node.runtime, node.path, dependency, node);
    if (plan) paths.push(plan.path);
  }
  return paths;
};
