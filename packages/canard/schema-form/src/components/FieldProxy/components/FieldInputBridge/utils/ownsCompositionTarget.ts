import type { CompositionEvent } from 'react';

import type { InputPositions } from '@/schema-form/helpers/focusTarget';

/**
 * Identify a composition inside this container without crossing another input position.
 * @param event - Composition event received by this input container.
 * @param inputPositions - Live containers for the form's mounted input positions.
 * @returns Whether the native target belongs to this position.
 */
export function ownsCompositionTarget(
  event: CompositionEvent<HTMLDivElement>,
  inputPositions: InputPositions | undefined,
): boolean {
  const container = event.currentTarget;
  const ownerWindow = container.ownerDocument.defaultView;
  if (!ownerWindow || !(event.target instanceof ownerWindow.Element))
    return false;
  for (
    let element: Element | null = event.target;
    element;
    element = element.parentElement
  ) {
    if (element === container) return true;
    if (inputPositions?.has(element)) return false;
  }
  return false;
}
