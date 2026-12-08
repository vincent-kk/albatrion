// Frozen for judge W from src/errors/utils/assembleCodeGroup.ts at 544b08ba1.
import { map as mapArray } from '@winglet/common-utils/array';

import type { Dictionary } from '@aileron/declare';

/**
 * Assemble a group's codes without widening its keys or literal values.
 * @param group - Group preceding the dot separator.
 * @param specifics - Bare specific literals keyed by their canonical names.
 * @returns Group-qualified values with the specific table's keys and order.
 */
export const assembleCodeGroup = <
  Group extends string,
  Specifics extends Readonly<Dictionary<string>>,
>(
  group: Group,
  specifics: Specifics,
) =>
  Object.fromEntries(
    mapArray(Object.entries(specifics), ([key, specific]) => [
      key,
      `${group}.${specific}`,
    ]),
  ) as { [Key in keyof Specifics]: `${Group}.${Specifics[Key]}` };
