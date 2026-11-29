import { cloneLite } from '@winglet/common-utils/object';

import type {
  Handler,
  HandlerContext,
  Value,
} from '../../../../__tests__/step-reference/types';

/** Value context and result captured from one invocation of the independent handler. */
export type HandlerCall = {
  /** Actual value passed by the interpreter before the handler mutated it. */
  readonly input: Value;
  /** Actual metadata snapshot before the handler mutated it. */
  readonly context: HandlerContext;
} & (
  | {
      /** Successful return for replay on the adapter. */
      readonly returned: Value;
    }
  | {
      /** Exception for replay at the same declaration. */
      readonly cause: unknown;
    }
);

/**
 * Observe the original call once, preserving any fixture-owned call counters.
 * @param handler - The authored rule used by the reference.
 * @param instance - Current lifetime of its attached field.
 * @param calls - Recorder for this reference layer.
 * @returns Original metadata with a recording invocation.
 */
export function observeHandler(
  handler: Handler,
  instance: number,
  calls: Map<string, HandlerCall>,
): Handler {
  return {
    ...handler,
    run(input, context) {
      const key = `${instance}:${handler.order}`;
      const snapshot = cloneLite({ input, context });
      try {
        const returned = handler.run(input, context);
        calls.set(key, { ...snapshot, returned: cloneLite(returned) });
        return returned;
      } catch (cause) {
        calls.set(key, { ...snapshot, cause });
        throw cause;
      }
    },
  };
}
