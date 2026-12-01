import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { stableEquals } from '@winglet/common-utils/object';

import type { CollectInjects } from '../../../types/reactions';
import { compareReactionOrder } from '../order/compareReactionOrder';
import { invokeInjectLayer } from './invokeInjectLayer';

/**
 * Plan a single injection layer and leave invocation to the charging operation.
 * @param seen - Baseline last observed by this layer, scoped for initialization.
 * @param view - Complete solution after the operation's current defaults.
 * @param inputTemplate - Authored root supplying destination candidates.
 * @returns Ordered charge keys and an invocation for the authorized layer.
 */
export const collectInjects: CollectInjects = (seen, view, inputTemplate) => {
  const firing = view.injects
    .filter(({ rule }) => {
      const previous = seen.fields.get(rule.instance);
      return (
        !previous?.injectDeclarations.includes(rule.declaration) ||
        !stableEquals(previous.output, view.fields.get(rule.instance)?.output)
      );
    })
    .map((attachment) => ({
      ...attachment,
      inputTemplate,
      rank: view.fields.get(attachment.rule.instance)?.rank ?? EMPTY_ARRAY,
    }))
    .sort(compareReactionOrder);
  return {
    firings: firing.map(({ rule }) => rule),
    collectWrites: (run, apply) =>
      invokeInjectLayer(firing, view.fields, run, apply),
  };
};
