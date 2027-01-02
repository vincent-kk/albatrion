import { isPlainObject } from '@winglet/common-utils/filter';

import { append } from '../step-reference/append';
import type { Reading, Value } from '../step-reference/types';

/**
 * Restate the readings of the step reference under the rule for declarations without a type in common (decision "types
 * that do not match"): the field stays and keeps its kinds and its source, reads nothing and has no fields below it. The
 * step reference reads the first declaration there. A condition the reference decided from such a value stays decided.
 * @param readings - The step reference's readings by address.
 * @returns New readings, with the value also left out of every container above.
 */
export function restateTypeConflicts(
  readings: ReadonlyMap<string, Reading>,
): Map<string, Reading> {
  const conflicts = [...readings]
    .filter(([, { isLive, hasTypeConflict }]) => isLive && hasTypeConflict)
    .map(([path]) => path);
  if (conflicts.length === 0) return new Map(readings);
  const drop = (path: string, value: Value): Value => {
    if (conflicts.includes(path)) return undefined;
    if (Array.isArray(value))
      return value.map((item, index) =>
        drop(append(path, String(index)), item),
      );
    if (!isPlainObject<Record<string, unknown>>(value)) return value;
    return Object.fromEntries(
      Object.entries(value)
        .filter(([name]) => !conflicts.includes(append(path, name)))
        .map(([name, entry]) => [name, drop(append(path, name), entry)]),
    );
  };
  return new Map(
    [...readings].map(([path, reading]) => {
      const isBelow = conflicts.some((at) => path.startsWith(at + '/'));
      const hasSource =
        conflicts.includes(path) && reading.keptSource !== undefined;
      return [
        path,
        {
          ...reading,
          isLive: reading.isLive && !isBelow,
          ...(hasSource && { isMisfit: true as const }),
          value: drop(path, reading.value),
          output: drop(path, reading.output),
        },
      ];
    }),
  );
}
