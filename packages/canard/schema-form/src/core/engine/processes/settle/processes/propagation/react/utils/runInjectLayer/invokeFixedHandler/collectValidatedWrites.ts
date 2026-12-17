import type { Report } from '../../../../../../structures/contract/types/operationOutcome';
import { CYCLIC } from '../../../../../../structures/state/constants/cyclic';
import type { InjectionWrite } from '../../../../../../structures/state/types/injectionState';
import { EXPECTED_REACTION_WRITE_VALUE_MESSAGE } from '../../../constants/errorMessages';
import { readInjectionInput } from '../readInjectionInput';
import { expandVirtualWrite } from './expandVirtualWrite';
import type { ValidatedEntry } from './readValidatedReturn';

/** The requested group and its malformed shape. */
type ShapeFailure = Extract<Report, { kind: 'virtualValues' }>;

/**
 * Copy values under their frozen declarations and flatten virtual entries in place (MODEL 176, 268, 274).
 * @param entries - Entries whose addresses have all been validated.
 * @param host - The firing occurrence for a shape failure.
 * @param origin - The approved firing that supplies the entries.
 * @returns The writes in merge order and the malformed virtual entries.
 */
export function collectValidatedWrites(
  entries: readonly ValidatedEntry[], host: ShapeFailure['host'], origin: Omit<InjectionWrite, 'path' | 'value'>,
): { writes: InjectionWrite[]; shapeFailure?: ShapeFailure } {
  const writes: InjectionWrite[] = [];
  let shapeFailure: ShapeFailure | undefined;
  for (const { path, field, value } of entries) {
    const [graph, local] = field;
    if (graph.members[local] !== null) {
      const expanded = expandVirtualWrite({ ...origin, path, value }, field, host);
      if (Array.isArray(expanded)) writes.push(...expanded);
      else shapeFailure = expanded;
    } else {
      const copied = readInjectionInput(value, field);
      if (copied === CYCLIC) throw new TypeError(EXPECTED_REACTION_WRITE_VALUE_MESSAGE);
      writes.push({ ...origin, path, value: copied });
    }
  }
  return { writes, shapeFailure };
}
