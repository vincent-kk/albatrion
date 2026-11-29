import { expect } from 'vitest';

import { handlerContext } from '../../../../__tests__/step-reference/handlerContext';
import type { inject } from '../../../../__tests__/step-reference/inject';
import { readProjection } from '../../../../__tests__/step-reference/readProjection';
import type { InjectAttachment } from '../../../types/solvedState';
import { readHandlerContext } from './readHandlerContext';
import type { HandlerCall } from './recordHandlerReturns';

/**
 * Bind reference selected handlers to an independent adapter invocation.
 * @param input - Reference layer's layout, immutable solved reads and context.
 * @param calls - Captures made when the interpreter ran each attached declaration.
 * @param compareCall - Assertion collector that receives each replayed call.
 * @returns Attachments in layout order, before the reaction plans its firing order.
 */
export function readInjectAttachments(
  [fields, projection, reference]: Parameters<typeof inject>,
  calls: ReadonlyMap<string, HandlerCall>,
  compareCall: (
    key: string,
    value: unknown,
    context: unknown,
    originalValue: unknown,
    originalContext: unknown,
  ) => void,
): InjectAttachment[] {
  return fields.flatMap((field) => {
    const { slot, position } = field;
    if (!projection.bySlot.get(slot.id)?.isLive) return [];
    const handlers = projection.selected.get(slot.id)?.handlers;
    if (!handlers?.length) return [];
    const originalValue = readProjection(projection, field.path);
    const originalContext = handlerContext(
      field,
      projection,
      reference.context,
    );
    const context = readHandlerContext(originalContext);
    return handlers.map(
      ({ order, schemaPath }) =>
        ({
          rule: {
            instance: slot.instance,
            declaration: String(order),
            schemaPath,
          },
          order: [order],
          preorder: order,
          arrayPositions: position,
          context,
          handler(value, invocationContext) {
            const key = `${slot.instance}:${order}`;
            compareCall(key, value, invocationContext, originalValue, context);
            const called = calls.get(key);
            expect(
              called,
              `Unexpected adapter invocation of ${key}`,
            ).toBeDefined();
            if (!called) return undefined;
            if ('cause' in called) throw called.cause;
            return called.returned;
          },
        }) satisfies InjectAttachment,
    );
  });
}
