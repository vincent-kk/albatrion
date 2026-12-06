import { expect } from 'vitest';

import type { KeyDirectory } from '../../KeyDirectory';
import type { DirectoryEntry, DirectoryNode } from '../../utils/directory/DirectorySlot';
import { hashDirectoryKey } from '../../utils/directory/hashDirectoryKey';

/**
 * Count a sealed trie's nodes, slots and entries, checking bitmap routing.
 * @param directory - A sealed exact-key directory
 * @param freeze - Whether all its reachable nodes, slot arrays and leaves are frozen
 * @returns Counts, leaf depth frequencies and the exact shape with owner tokens omitted
 */
export function inspectKeyDirectory<Value>(directory: KeyDirectory<Value>, freeze = false) {
  const root = Reflect.get(directory, '__root__') as DirectoryNode<Value> | undefined;
  const counts = { nodes: 0, slots: 0, entries: 0, collisions: 0, depth: [0, 0, 0, 0, 0, 0, 0] };
  const path: number[] = [];
  const observe = (entry: DirectoryEntry<Value>) => {
    expect(entry.hash).toBe(hashDirectoryKey(entry.key));
    for (const [level, digit] of path.entries()) expect((entry.hash >>> (5 * level)) & 31).toBe(digit);
    counts.entries++;
    counts.depth[path.length - 1]++;
    if (freeze) Object.freeze(entry);
    return { key: entry.key, hash: entry.hash, value: entry.value };
  };
  const walk = (node: DirectoryNode<Value>): object => {
    counts.nodes++;
    counts.slots += node.slots.length;
    let offset = 0;
    const slots = [];
    for (let digit = 0; digit < 32; digit++) {
      if (!(node.mask & (1 << digit))) continue;
      path.push(digit);
      const slot = node.slots[offset++];
      expect(slot).toBeDefined();
      if ('mask' in slot) slots.push(walk(slot));
      else if ('entries' in slot) {
        counts.collisions++;
        expect(slot.entries.map(({ key }) => key)).toStrictEqual(slot.entries.map(({ key }) => key).sort());
        expect(slot.entries.every(({ hash }) => hash === slot.hash)).toBe(true);
        slots.push({ hash: slot.hash, entries: slot.entries.map(observe) });
        if (freeze) { Object.freeze(slot.entries); Object.freeze(slot); }
      } else slots.push(observe(slot));
      path.pop();
    }
    expect(offset).toBe(node.slots.length);
    if (freeze) { Object.freeze(node.slots); Object.freeze(node); }
    return { mask: node.mask, slots };
  };
  const shape = root && walk(root);
  return { ...counts, shape };
}
