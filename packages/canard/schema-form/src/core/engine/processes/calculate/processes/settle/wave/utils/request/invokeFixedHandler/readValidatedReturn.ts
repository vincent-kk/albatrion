import type { ReactionPath } from '../../../../../../structures/state/types/reactionPath';
import type { State } from '../../../../../../structures/state/types/state';
import type { InjectionTarget } from '../followInjectionPath';
import { readInjectEntries } from '../readInjectEntries';
import { validateFixedTarget } from '../validateFixedTarget';

/** A private proposal paired with its frozen address. */
export type ValidatedEntry = InjectionTarget & {
  readonly value: unknown;
  /** The address as the handler wrote it. */
  readonly pointer: string;
};

/**
 * Resolve every address a handler returned in the layout the wave started with, before any proposed value is copied.
 * @param state - The state at the start of the wave.
 * @param from - The address of the field that runs the handler.
 * @param returned - The complete return.
 * @returns The entries whose address the form's data can have, in return order, and the first other address.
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
    if (target) entries.push({ ...target, value, pointer });
    else missing ??= pointer;
  }
  return { entries, missing };
}
