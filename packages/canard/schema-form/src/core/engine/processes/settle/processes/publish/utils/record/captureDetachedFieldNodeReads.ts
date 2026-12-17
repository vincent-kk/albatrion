import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import type { FieldNodeRecord } from '../../../../../../structures/record';
import {
  readFieldNodeErrors,
  readFieldNodeUnboundErrors,
} from '../../../../../validation';
import type { WatchValuesSnapshot } from '../readings/readFieldNodeWatchValues';
import { readFieldNodeWatchValues } from '../readings/readFieldNodeWatchValues';
import { readFieldNodeDefaultValue } from '../readings/readFieldNodeDefaultValue';
import { readFieldNodeInactiveValues } from '../readings/readFieldNodeInactiveValues';

/**
 * Retain the last committed reads before an exiting node's live path is cleared.
 * @param node - Departing occurrence whose reference remains externally readable
 * @param watchSnapshot - Previous output value and effective schema for watched reads
 * @param load - The node's load source when the caller already read it, equal to `readFieldNodeDefaultValue(node)`; read here when absent
 * @returns Nothing; the node retains its frozen reads in `__detachedReads__`
 */
export const captureDetachedFieldNodeReads = <
  Self extends FieldNodeRecord<Self>,
>(
  node: Self,
  watchSnapshot: WatchValuesSnapshot,
  load?: { readonly value: unknown },
): void => {
  const runtime = node.runtime;
  if (runtime.blueprint.capabilities.hasWatch) {
    node.__watchValues__ = undefined;
    readFieldNodeWatchValues(node, watchSnapshot);
  }
  const reads = Object.freeze({
    errors: readFieldNodeErrors(node),
    unboundErrors: readFieldNodeUnboundErrors(node),
    isMisfit: runtime.misfitPaths.has(node.path),
    misfits: runtime.misfitsMemo?.get(node.path)?.paths ?? EMPTY_ARRAY,
    defaultValue:
      node.behavior.type === NODE_TYPE_VIRTUAL
        ? readFieldNodeDefaultValue(node)
        : load
          ? load.value
          : readFieldNodeDefaultValue(node),
    ...(node.behavior.type === NODE_TYPE_VIRTUAL
      ? { inactiveValues: readFieldNodeInactiveValues(node) }
      : undefined),
    isVisible: node.isVisible,
    isReadOnly: node.isReadOnly,
    isDisabled: node.isDisabled,
  });
  node.__detachedReads__ = reads;
};
