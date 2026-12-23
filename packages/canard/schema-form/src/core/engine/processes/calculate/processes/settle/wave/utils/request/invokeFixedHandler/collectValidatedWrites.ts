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
 * @param entries - The entries whose addresses some declaration offers.
 * @param source - The field and the declaration of the handler, for a shape failure.
 * @param owner - The field that runs the handler.
 * @returns The writes in return order and the last malformed group entry, which writes nothing.
 * @throws TypeError when a value contains itself.
 */
export function collectValidatedWrites(
  entries: readonly ValidatedEntry[],
  source: Pick<ShapeFailure, 'host' | 'schemaPath'>,
  owner: number,
): { writes: InjectionWrite[]; shapeFailure?: ShapeFailure } {
  const writes: InjectionWrite[] = [];
  let shapeFailure: ShapeFailure | undefined;
  for (const { path, field, value } of entries) {
    const [graph, local] = field;
    if (graph.members[local] !== null) {
      const expanded = expandVirtualWrite(
        { owner, path, value },
        field,
        source,
      );
      if (Array.isArray(expanded)) writes.push(...expanded);
      else shapeFailure = expanded;
      continue;
    }
    const copied = readInjectionInput(value, field);
    if (copied === CYCLIC)
      throw new TypeError(EXPECTED_REACTION_WRITE_VALUE_MESSAGE);
    writes.push({ owner, path, value: copied });
  }
  return { writes, shapeFailure };
}
