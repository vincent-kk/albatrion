import type { WorkCounts } from './counts';

/** Ordered register table and optional calculation-specific sweep probe. */
type ObservableRegisters<Key, Value> = Map<Key, Value> & {
  finishSweep?: (rollback: boolean) => number;
};

/**
 * Count changes to a register table owned by one measured layout.
 * @param registers - Fresh gate or formula register table
 * @param counts - Active operation's counters
 */
export function observeRegisters<Key, Value>(
  registers: ObservableRegisters<Key, Value>,
  counts: WorkCounts,
): void {
  const set = registers.set.bind(registers);
  const remove = registers.delete.bind(registers);
  const clear = registers.clear.bind(registers);
  registers.set = (key, value) => {
    if (!registers.has(key) || !Object.is(registers.get(key), value))
      counts.registersChanged++;
    return set(key, value);
  };
  registers.delete = (key) => {
    const removed = remove(key);
    if (removed) counts.registersChanged++;
    return removed;
  };
  registers.clear = () => {
    counts.registersChanged += registers.size;
    clear();
  };
  const finish = registers.finishSweep?.bind(registers);
  if (finish)
    registers.finishSweep = (rollback) => {
      const restored = finish(rollback);
      counts.registersChanged += restored;
      return restored;
    };
}
