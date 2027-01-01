import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { Portion } from '../../../../../../structures/state/types/portion';
import type { State } from '../../../../../../structures/state/types/state';

/**
 * Put together what an address holds whose place cannot divide it: the source is its own part, and what waits there belongs to fields of
 * other places.
 * @param state - The state; an object without a part of a field joins `ownRecords`.
 * @param waiting - What waits at the address, if anything does.
 * @param source - What the address stores.
 * @returns Both parts, each with its owner.
 */
export function joinParts(
  state: State,
  waiting: Portion | undefined,
  source: unknown,
): Portion {
  if (waiting?.kind === 'rows' && isArray(source))
    return {
      kind: 'rows',
      rows: source.map((own, index) => ({
        own,
        field: waiting.rows[index]?.field ?? {
          kind: 'whole',
          value: undefined,
        },
        original: waiting.rows[index]?.original,
      })),
    };
  if (waiting?.kind !== 'object' || !isPlainObject(source))
    return waiting ?? { kind: 'whole', value: source };
  state.ownRecords.add(source);
  return { kind: 'object', own: source, fields: waiting.fields };
}
