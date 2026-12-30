import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import type { FieldNodeRecord } from '../../../../../../structures/record';
import { verifyTrace } from '../../../../../../foundations/utils/trace/verifyTrace';
import { sameModelValue } from '../../../../structures/contract/utils/readings/sameModelValue';
import { getLoadValue } from './getLoadValue';
import { readLoadProperty } from './readLoadProperty';
import { readLoadSegments } from './readLoadSegments';

/**
 * Compare the form output at one occurrence's path with its last root load output.
 * @param node - Occurrence with constructor-initialized memo fields and cached path syntax
 * @returns False before a root load or after detach; otherwise the memoized difference of content (`sameModelValue`), to which the order of keys does not count
 */
export const readFieldNodeIsDivergent = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): boolean => {
  const baseline = node.runtime.loadBaseline;
  if (!baseline || node.isDetached) return false;
  let segments = node.__divergenceSegments__;
  if (!segments || !Object.is(node.path, node.__divergencePath__)) {
    if (node.behavior.type === NODE_TYPE_VIRTUAL) {
      if (!node.__parent__) return false;
      const current = getLoadValue(
        node.rootNode.__outputValue__,
        node.__parent__.path,
      );
      const base = getLoadValue(baseline.value, node.__parent__.path);
      return (node.blueprintNode.fields ?? []).some(
        (name) =>
          !sameModelValue(
            readLoadProperty(current, name),
            readLoadProperty(base, name),
          ),
      );
    }
    segments = readLoadSegments(node);
    node.__divergencePath__ = node.path;
    node.__divergenceSegments__ = segments;
  }
  const current = getLoadValue(
    node.rootNode.__outputValue__,
    node.path,
    segments,
  );
  const base = getLoadValue(baseline.value, node.path, segments);
  if (
    verifyTrace(
      [node.__divergenceCurrent__, node.__divergenceBase__],
      [current, base],
    )
  )
    return node.__isDivergent__;
  const result = !sameModelValue(current, base);
  node.__divergenceCurrent__ = current;
  node.__divergenceBase__ = base;
  node.__isDivergent__ = result;
  return result;
};
