import { readInjectEntries } from '../readInjectEntries';

import type { Report } from '../../../../../../structures/contract/types/operationOutcome';
import type { State } from '../../../../../../structures/state/types/state';
import type { ReactionPath } from '../../../../../../structures/state/types/reactionLineage';
import { validateFixedTarget } from '../validateFixedTarget';
import type { InputField } from '../readInjectionInput/utils/readInjectionInputKeys';

/** A private proposal paired with its frozen declaration address. */
export type ValidatedEntry = {
  readonly path: ReactionPath;
  readonly field: InputField;
  readonly value: unknown;
};

/**
 * Resolve every emitted address in one frozen layout before copying any proposed value (MODEL 268).
 * @param state - The declaration layout of the completed Solve.
 * @param from - The firing field's typed address.
 * @param returned - The callback's complete return.
 * @returns All valid entries or the first missing returned address.
 */
export function readValidatedReturn(
  state: State, from: ReactionPath, returned: Parameters<typeof readInjectEntries>[0],
): ValidatedEntry[] | Extract<Report, { kind: 'injectTarget' }>['targetPath'] {
  const entries: ValidatedEntry[] = [];
  for (const { pointer, value } of readInjectEntries(returned)) {
    if (value === undefined) continue;
    const target = validateFixedTarget(state, from, pointer);
    if (target === undefined) return pointer;
    entries.push({ ...target, value });
  }
  return entries;
}
