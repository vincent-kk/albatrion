import type { ReactionPath } from '../../../../../../structures/state/types/reactionPath';
import type { State } from '../../../../../../structures/state/types/state';
import { readInjectEntries } from '../readInjectEntries';
import type { InputField } from '../readInjectionInput/readInjectionInputKeys';
import { validateFixedTarget } from '../validateFixedTarget';

/** A private proposal paired with its frozen declaration address. */
export type ValidatedEntry = {
  readonly path: ReactionPath;
  readonly field: InputField;
  readonly value: unknown;
};

/**
 * Resolve every address a handler returned in the layout the wave started with, before any proposed value is copied.
 * @param state - The state at the start of the wave.
 * @param from - The address of the field that runs the handler.
 * @param returned - The complete return.
 * @returns The entries some declaration offers, in return order, and the first address none offers.
 */
export function readValidatedReturn(
  state: State,
  from: ReactionPath,
  returned: Parameters<typeof readInjectEntries>[0],
): {
  readonly entries: ValidatedEntry[];
  readonly missing: string | undefined;
} {
  const entries: ValidatedEntry[] = [];
  let missing: string | undefined;
  for (const { pointer, value } of readInjectEntries(returned)) {
    const target = validateFixedTarget(state, from, pointer);
    if (target === null) continue;
    if (target) entries.push({ ...target, value });
    else missing ??= pointer;
  }
  return { entries, missing };
}
