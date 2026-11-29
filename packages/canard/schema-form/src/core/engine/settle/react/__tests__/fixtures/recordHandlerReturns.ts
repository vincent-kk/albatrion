import { cloneLite } from '@winglet/common-utils/object';

import type { Projection } from '../../../../__tests__/step-reference/project';
import type {
  Field,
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
      /** Successful return for replay on the adapter. */ readonly returned: Value;
    }
  | {
      /** Exception for replay at the same declaration. */ readonly cause: unknown;
    }
);

/**
 * Instrument the interpreter's attached handlers without changing the reference module.
 * @param fields - Layout from this completed solve.
 * @param projection - Reference values and attached handlers for one layer.
 * @returns A captured observation and the calls it records during reference invocation.
 */
export function recordHandlerReturns(fields: Field[], projection: Projection) {
  const selected = new Map(projection.selected);
  const calls = new Map<string, HandlerCall>();
  for (const { slot } of fields) {
    const facets = selected.get(slot.id);
    if (!facets?.handlers?.length) continue;
    selected.set(slot.id, {
      ...facets,
      handlers: facets.handlers.map((handler) =>
        observe(handler, slot.instance),
      ),
    });
  }
  return { calls, projection: { ...projection, selected } };

  /**
   * Observe the original call once, preserving any fixture-owned call counters.
   * @param handler - The authored rule used by the reference.
   * @param instance - Current lifetime of its attached field.
   * @returns The original rule metadata with a recording procedure.
   */
  function observe(handler: Handler, instance: number): Handler {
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
}
