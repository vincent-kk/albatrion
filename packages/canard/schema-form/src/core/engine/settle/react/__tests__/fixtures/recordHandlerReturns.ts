import type { Projection } from '../../../../__tests__/step-reference/project';
import type { Field } from '../../../../__tests__/step-reference/types';
import { type HandlerCall, observeHandler } from './observeHandler';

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
        observeHandler(handler, slot.instance, calls),
      ),
    });
  }
  return { calls, projection: { ...projection, selected } };
}
