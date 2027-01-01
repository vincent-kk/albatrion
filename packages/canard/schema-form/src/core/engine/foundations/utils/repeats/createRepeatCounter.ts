import { REPEAT_LIMIT } from '@/schema-form/core/engine/foundations/constants/repeatLimit';
import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type RepeatsByAddress = Map<string, number>;

/**
 * Count the declarations in combinations that bring nothing new, for one stage of opening one form. A combination with a
 * declaration no earlier one had is free, so a schema that states each thing once never comes near the limit, however long
 * it is.
 * @returns A function that takes the addresses of the declarations of each distinct combination and the number of questions how
 *   they stand to each other, and throws `SchemaFormError` (`BUDGET_EXCEEDED`, phase `compile`) at the address that comes back most often
 *   once there are too many.
 */
export function createRepeatCounter(): (
  addresses: readonly string[],
  questions?: number,
) => void {
  const repeats: RepeatsByAddress = new Map();
  let count = 0;
  return (addresses, questions = 0) => {
    const known = repeats.size;
    for (const address of addresses)
      if (!repeats.has(address)) repeats.set(address, 0);
    if (repeats.size > known) return;
    for (const address of new Set(addresses))
      repeats.set(address, repeats.get(address)! + 1);
    // Telling where a declaration stands costs as much time and memory as the declaration.
    count += addresses.length + questions;
    if (count > REPEAT_LIMIT) throw createRepeatError(repeats, count);
  };
}

/** Name the address that comes back most often, the first of several. */
function createRepeatError(repeats: RepeatsByAddress, count: number) {
  const [schemaPath, times] = [...repeats].reduce((most, each) =>
    each[1] > most[1] ? each : most,
  );
  return new SchemaFormError(
    FormErrorCode.BudgetExceeded,
    `Schema budget exceeded at ${schemaPath}: definitions that lead to each other meet here in ${times} combinations, and the schema repeats ${count} declarations where ${REPEAT_LIMIT} are allowed. State fewer conditions around a definition that refers to itself, or split the definition.`,
    { schemaPath, phase: 'compile', count, limit: REPEAT_LIMIT },
  );
}
