import { REPEAT_LIMIT } from '@/schema-form/core/engine/foundations/constants/repeatLimit';
import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type WaysByAddress = Map<string, number>;

/**
 * Count the declarations that the fragments and references of a field write out again, over all fields of one form. Where
 * several of them lead to a definition, everything it consists of is written out for each way, so a few definitions in a row
 * multiply the ways. The count stops such a schema while it is written out, before it stops the browser.
 * @returns A function that takes the declaration of the field whose fragments and references are followed, by id, and the address
 *   of what they lead to, and throws `SchemaFormError` (`BUDGET_EXCEEDED`, phase `compile`) at the address with the most ways
 *   once there are too many. Two declarations of one field that lead to the same definition repeat nothing: their ways add up
 *   and do not multiply.
 */
export function createPieceCounter(): (owner: number, address: string) => void {
  let current: number | undefined;
  let ways: WaysByAddress = new Map();
  let count = 0;
  return (owner, address) => {
    if (owner !== current) {
      current = owner;
      ways = new Map();
    }
    const known = ways.get(address) ?? 0;
    ways.set(address, known + 1);
    if (known && ++count > REPEAT_LIMIT) throw createPieceError(ways, count);
  };
}

/** Name the address with the most ways, the first of several. */
function createPieceError(ways: WaysByAddress, count: number) {
  const [schemaPath, times] = [...ways].reduce((most, each) =>
    each[1] > most[1] ? each : most,
  );
  return new SchemaFormError(
    FormErrorCode.BudgetExceeded,
    `Schema budget exceeded at ${schemaPath}: fragments and references lead one field here in ${times} ways, and the schema repeats ${count} declarations where ${REPEAT_LIMIT} are allowed. Refer to the definition from fewer fragments, or state what they share once.`,
    { schemaPath, phase: 'compile', count, limit: REPEAT_LIMIT },
  );
}
