import type { State } from '../../../../../../../structures/state/types/state';
import { readPrefixLength } from '../../../../../../../structures/state/utils/readings/readPrefixLength';

/**
 * Keep a loaded list's membership and combine each proposed position with its protected portion.
 * @param state - The working state.
 * @param target - The array occurrence.
 * @param value - Its private proposal.
 * @param loaded - Its accepted initial list, when supplied by the load.
 * @param protect - Protection applied recursively to each declared item.
 * @returns The replacement list, or the unchanged proposal if no part needs protection.
 */
export function protectInjectionList(state: State, target: number, value: unknown, loaded: unknown[] | undefined,
  protect: (state: State, child: number | undefined, value: unknown, initial?: unknown) => unknown): unknown {
  const proposed: unknown[] = Array.isArray(value) ? value : [];
  const items = state.items[target] ?? [];
  if (loaded) {
    const length = Math.min(Math.max(loaded.length, proposed.length), Math.max(loaded.length, readPrefixLength(state, target)));
    return Array.from({ length }, (_, position) =>
      position < loaded.length && items[position] === undefined ? loaded[position] :
        protect(state, items[position], proposed[position], loaded[position]));
  }
  let result: unknown[] | undefined;
  for (let position = 0; position < items.length; position++) {
    const next = proposed[position];
    const held = protect(state, items[position], next);
    if (held === next) continue;
    result ??= proposed.slice();
    result[position] = held;
  }
  return result ?? value;
}
