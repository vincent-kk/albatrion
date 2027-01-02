import { useState } from 'react';

import type { Nullable } from '@aileron/declare';

/** Distinguishes a missing hold from a hold on an empty field. */
const NO_HOLD = Symbol();

/**
 * Hold a controlled number input's unreadable display while the field value stays the same.
 * @param value - Current field value, including an empty reading.
 * @param controlled - Whether the input renders from the field value.
 * @returns Whether to hold the display, plus callbacks to hold on bad input and release on a readable edit or blur.
 */
export function useBadInputHold(
  value: Nullable<number> | undefined,
  controlled: boolean,
) {
  const [heldAgainst, setHeldAgainst] = useState<typeof value | typeof NO_HOLD>(
    NO_HOLD,
  );
  const isHeld =
    controlled && heldAgainst !== NO_HOLD && Object.is(heldAgainst, value);
  if (controlled && heldAgainst !== NO_HOLD && !isHeld) setHeldAgainst(NO_HOLD);

  return [
    isHeld,
    () => {
      if (controlled) setHeldAgainst(value);
    },
    () => {
      if (controlled) setHeldAgainst(NO_HOLD);
    },
  ] as const;
}
