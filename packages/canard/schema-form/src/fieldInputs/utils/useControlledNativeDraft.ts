import { type CompositionEvent, useCallback, useRef } from 'react';

/**
 * Show a delivered reading on the native input outside its active composition.
 * The DOM itself holds the preedit, so a render has no draft to copy back to it.
 * @param reading - Current text to display, or undefined for native default-value mode.
 * @returns Native input handlers and the composition flag used by blur recovery.
 */
export function useControlledNativeDraft(reading: string | undefined) {
  const isComposing = useRef(false);
  const applyReading = useCallback(
    (input: HTMLInputElement | null) => {
      if (
        input !== null &&
        reading !== undefined &&
        !isComposing.current &&
        input.value !== reading
      )
        input.value = reading;
    },
    [reading],
  );
  const startComposition = useCallback(() => {
    isComposing.current = true;
  }, []);
  const endComposition = useCallback(
    (event: CompositionEvent<HTMLInputElement>) => {
      isComposing.current = false;
      applyReading(event.currentTarget);
    },
    [applyReading],
  );
  return {
    isComposing,
    inputProps: {
      ref: reading === undefined ? undefined : applyReading,
      onCompositionStart: startComposition,
      onCompositionEnd: endComposition,
    },
  };
}
