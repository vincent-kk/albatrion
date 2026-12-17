import {
  OPERATION_REPORT_VIRTUAL_VALUES,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { Report } from '../../../../../../structures/contract/types/operationOutcome';
import { CYCLIC } from '../../../../../../structures/state/constants/cyclic';
import type { InjectionWrite } from '../../../../../../structures/state/types/injectionState';
import { formatReactionPath } from '../../../../../../structures/state/utils/address/formatReactionPath';
import { EXPECTED_REACTION_WRITE_VALUE_MESSAGE } from '../../../constants/errorMessages';
import { readInjectionInput } from '../readInjectionInput';
import type { InputField } from '../readInjectionInput/utils/readInjectionInputKeys';

/**
 * Expand a validated virtual address at its position in the return (MODEL 176, 274).
 * @param write - The validated address, proposed value and firing lineage.
 * @param field - The declared group in the frozen layout.
 * @param host - The firing occurrence for a shape failure.
 * @returns Ordered member entries, or the refusal of just this group entry.
 */
export function expandVirtualWrite(
  write: InjectionWrite, field: InputField, host: Extract<Report, { kind: 'virtualValues' }>['host'],
): InjectionWrite[] | Extract<Report, { kind: 'virtualValues' }> {
  const [graph, local] = field;
  const names = graph.members[local]!;
  if (!Array.isArray(write.value) || write.value.length !== names.length)
    return {
      kind: OPERATION_REPORT_VIRTUAL_VALUES, host, schemaPath: write.origin.schemaPath, expectedLength: names.length,
      received: write.value, sourcePath: formatReactionPath(write.path),
    };
  const entries: InjectionWrite[] = [];
  for (const [index, name] of names.entries()) {
    const supplied = write.value[index];
    if (supplied === undefined) continue;
    const member = graph.childByKey[graph.parent[local]]!.get(name)![0];
    const value = readInjectionInput(supplied, [graph, member]);
    if (value === CYCLIC) throw new TypeError(EXPECTED_REACTION_WRITE_VALUE_MESSAGE);
    entries.push({ ...write, path: [...write.path.slice(0, -1), name], value });
  }
  return entries;
}
