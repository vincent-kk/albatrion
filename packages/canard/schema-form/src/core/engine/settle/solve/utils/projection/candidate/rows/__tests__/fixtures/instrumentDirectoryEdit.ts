/** Copy work for a single editor whose predecessor was nonempty. */
export interface DirectoryEditBound {
  readonly copies: number;
  readonly changedKeys: number;
  readonly maxHops: number;
  readonly previousNodes: number;
}

interface DirectoryEditCounters {
  directoryNodeCopies: number;
  directoryLookups: number;
  directoryReadHops: number;
  directoryEditBounds?: DirectoryEditBound[];
}

/** @param node - A root or a slot. @returns Nodes in the trie below it, excluding all leaves. */
function countNodes(node: unknown): number {
  if (!node || typeof node !== 'object' || !('mask' in node)) return 0;
  const children = Reflect.get(node, 'slots') as readonly unknown[];
  return children.reduce<number>((sum, slot) => sum + countNodes(slot), 1);
}

/**
 * Observe genuine writes and copies of one editor without charging diagnostic reads to the workload.
 * @param directory - Sealed version supplying the shared nodes
 * @param editor - Product editor opened from it
 * @param counters - Probe counters that are active during the edit
 * @returns The editor with per-seal observations attached during the directed measurement
 */
export function instrumentDirectoryEdit(directory: object, editor: object, counters: DirectoryEditCounters): object {
  const bounds = counters.directoryEditBounds;
  const previousNodes = countNodes(Reflect.get(directory, '__root__'));
  if (!bounds || !previousNodes) return editor;

  const get: unknown = Reflect.get(editor, 'get');
  const write: unknown = Reflect.get(editor, 'write');
  const seal: unknown = Reflect.get(editor, 'seal');
  if (typeof get !== 'function' || typeof write !== 'function' || typeof seal !== 'function')
    throw new Error('Missing key directory editor probe');

  const changed = new Set<string>();
  let maxHops = 0;
  let copies = 0;
  Reflect.set(editor, 'write', (key: string, value: unknown) => {
    const lookups = counters.directoryLookups;
    const hops = counters.directoryReadHops;
    try {
      if (!Object.is(Reflect.apply(get, editor, [key]), value)) {
        changed.add(key);
        maxHops = Math.max(maxHops, counters.directoryReadHops - hops);
      }
    } finally {
      counters.directoryLookups = lookups;
      counters.directoryReadHops = hops;
    }
    const before = counters.directoryNodeCopies;
    const result: unknown = Reflect.apply(write, editor, [key, value]);
    copies += counters.directoryNodeCopies - before;
    return result;
  });
  Reflect.set(editor, 'seal', () => {
    const result: unknown = Reflect.apply(seal, editor, []);
    bounds.push({ copies, changedKeys: changed.size, maxHops, previousNodes });
    return result;
  });
  return editor;
}
