import type { Report } from '../../../../../../structures/contract/types/operationOutcome';
import { CYCLIC } from '../../../../../../structures/state/constants/cyclic';
import type { InjectionWrite } from '../../../../../../structures/state/types/injectionState';
import { EXPECTED_REACTION_WRITE_VALUE_MESSAGE } from '../../../constants/errorMessages';
import { readInjectionInput } from '../readInjectionInput';
import { expandVirtualWrite } from './expandVirtualWrite';
import type { ValidatedEntry } from './readValidatedReturn';

/** A virtual group entry whose value is not a tuple of its members. */
type ShapeFailure = Extract<Report, { kind: 'virtualValues' }>;

/**
 * Copy the values of the entries under their declarations and turn an entry for a virtual group into its members'.
 * @param entries - The entries with a valid address.
 * @param source - The run of the handler, for the reports of its entries.
 * @param owner - The field that runs the handler.
 * @returns The writes in return order and the first malformed group entry; such an entry writes nothing.
 * @throws TypeError when a value contains itself.
 */
export function collectValidatedWrites(
  entries: readonly ValidatedEntry[],
  source: InjectionWrite['source'],
  owner: number,
): {
  writes: InjectionWrite[];
  shapeFailure?: { readonly report: ShapeFailure; readonly place: number };
} {
  const writes: InjectionWrite[] = [];
  let shapeFailure: ReturnType<typeof collectValidatedWrites>['shapeFailure'];
  for (const { field, ...entry } of entries) {
    const write = { ...entry, owner, source };
    if (field && field[0].members[field[1]] !== null) {
      const expanded = expandVirtualWrite(write, field);
      if (Array.isArray(expanded)) writes.push(...expanded);
      else shapeFailure ??= { report: expanded, place: entry.place };
      continue;
    }
    const copied = readInjectionInput(entry.value, field);
    if (copied === CYCLIC)
      throw new TypeError(EXPECTED_REACTION_WRITE_VALUE_MESSAGE);
    writes.push({ ...write, value: copied });
  }
  return { writes, shapeFailure };
}
