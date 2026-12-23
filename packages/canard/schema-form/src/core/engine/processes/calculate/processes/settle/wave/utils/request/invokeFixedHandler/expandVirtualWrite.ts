import { OPERATION_REPORT_VIRTUAL_VALUES } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { Report } from '../../../../../../structures/contract/types/operationOutcome';
import { CYCLIC } from '../../../../../../structures/state/constants/cyclic';
import type { InjectionWrite } from '../../../../../../structures/state/types/injectionState';
import { formatPath } from '../../../../../../structures/state/utils/address/formatPath';
import { EXPECTED_REACTION_WRITE_VALUE_MESSAGE } from '../../../constants/errorMessages';
import { readInjectionInput } from '../readInjectionInput';
import type { InputField } from '../readInjectionInput/readInjectionInputKeys';

/**
 * Turn an entry for a virtual group into one entry per member, at its position in the return.
 * @param write - The group's address and proposed value; `undefined` clears every member.
 * @param field - The declared group.
 * @param source - The field and the declaration of the handler, for a shape failure.
 * @returns The members' entries in order, leaving out an `undefined` position of a tuple, or the refusal of this entry.
 * @throws TypeError when a member's value contains itself.
 */
export function expandVirtualWrite(
  write: InjectionWrite,
  field: InputField,
  source: Pick<
    Extract<Report, { kind: 'virtualValues' }>,
    'host' | 'schemaPath'
  >,
): InjectionWrite[] | Extract<Report, { kind: 'virtualValues' }> {
  const [graph, local] = field;
  const names = graph.members[local]!;
  const address = (name: string) => [...write.path.slice(0, -1), name];
  if (write.value === undefined)
    return names.map((name) => ({ ...write, path: address(name) }));
  if (!Array.isArray(write.value) || write.value.length !== names.length)
    return {
      kind: OPERATION_REPORT_VIRTUAL_VALUES,
      ...source,
      expectedLength: names.length,
      received: write.value,
      sourcePath: formatPath(write.path),
    };
  const entries: InjectionWrite[] = [];
  for (const [index, name] of names.entries()) {
    const supplied = write.value[index];
    if (supplied === undefined) continue;
    const member = graph.childByKey[graph.parent[local]]!.get(name)![0];
    const value = readInjectionInput(supplied, [graph, member]);
    if (value === CYCLIC)
      throw new TypeError(EXPECTED_REACTION_WRITE_VALUE_MESSAGE);
    entries.push({ ...write, path: address(name), value });
  }
  return entries;
}
