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
  /** The place of the entry in the return. */
  readonly place: number;
};

/**
 * Resolve every address a handler returned in the layout the wave started with, before any proposed value is copied.
 * @param state - The state at the start of the wave.
 * @param from - The address of the field that runs the handler.
 * @param returned - The complete return.
 * @returns The entries in return order and the first invalid address. A climb above the root contributes neither.
 */
export function readValidatedReturn(
  state: State,
  from: ReactionPath,
  returned: Parameters<typeof readInjectEntries>[0],
): {
  readonly entries: ValidatedEntry[];
  readonly missing: Pick<ValidatedEntry, 'pointer' | 'place'> | undefined;
} {
  const entries: ValidatedEntry[] = [];
  let missing: ReturnType<typeof readValidatedReturn>['missing'];
  for (const [place, { pointer, value }] of readInjectEntries(
    returned,
  ).entries()) {
    const target = validateFixedTarget(state, from, pointer);
    if (target === null) continue;
    if (target) entries.push({ ...target, value, pointer, place });
    else missing ??= { pointer, place };
  }
  return { entries, missing };
}
