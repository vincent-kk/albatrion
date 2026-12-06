/** Width of an address digit, shared by internal and leaf pages. */
export const PAGE_WIDTH = 32;

/** A leaf stores one occupied set of values at its original aligned address. */
interface LeafPage<Value> {
  readonly owner: object;
  readonly start: number;
  readonly stride: 1;
  readonly values: (Value | undefined)[];
  mask: number;
}

/** An occupied path can skip any number of unary address digits. */
export type Page<Value> = LeafPage<Value> | {
  readonly owner: object;
  readonly start: number;
  readonly stride: number;
  readonly children: (Page<Value> | undefined)[];
  /** Occupied cells below the page, kept only by a counted store. */
  readonly count?: number;
};

/** Last reached leaf of an otherwise immutable addressing directory. */
export interface PageCursor<Value> {
  block: number;
  leaf: LeafPage<Value> | undefined;
}

/**
 * Attach a cursor outside the directory's observed shape.
 * @param directory - Page editor or selected container that owns the cache
 * @returns Nothing. The cursor remains private to that directory.
 */
export function attachCursor<Value>(directory: object): void {
  Object.defineProperty(directory, '__cursor__', {
    value: { block: -PAGE_WIDTH, leaf: undefined } satisfies PageCursor<Value>,
  });
}

/**
 * Read an address and reuse its leaf for nearby accesses to the same version.
 * @param cursor - Local cache of the last accessed leaf
 * @param root - Selected root with its actual aligned address
 * @param address - Requested nonnegative cell ordinal
 * @returns Value installed at that exact address, if present.
 */
export function readAtCursor<Value>(
  cursor: PageCursor<Value>, root: Page<Value> | undefined, address: number,
): Value | undefined {
  const offset = address - cursor.block;
  if (offset >= 0 && offset < PAGE_WIDTH) return cursor.leaf?.values[offset];
  if (address < 0) return undefined;
  let page = root;
  while (page) {
    const digit = Math.floor((address - page.start) / page.stride);
    if (digit < 0 || digit >= PAGE_WIDTH) break;
    if ('values' in page) {
      cursor.block = page.start;
      cursor.leaf = page;
      return page.values[digit];
    }
    page = page.children[digit];
  }
  cursor.block = Math.floor(address / PAGE_WIDTH) * PAGE_WIDTH;
  cursor.leaf = undefined;
  return undefined;
}

/**
 * Count the occupied cells of a counted store's page.
 * @param page - A page of a counted store, or absence
 * @returns The population of a leaf's mask, an internal page's `count`, or 0 for absence.
 * @throws Error for an internal page without a count, which belongs to an uncounted store.
 */
export function countPage<Value>(page: Page<Value> | undefined): number {
  if (!page) return 0;
  if (!('values' in page)) {
    if (page.count === undefined) throw new Error('An uncounted page store keeps no occupancy counts');
    return page.count;
  }
  let count = 0;
  for (let rest = page.mask >>> 0; rest; rest = (rest & (rest - 1)) >>> 0) count++;
  return count;
}

/**
 * Find the least address with no value in a counted store, descending once.
 * @param root - Root page of a counted store, or absence
 * @returns The least unoccupied nonnegative address.
 * @throws Error when the store keeps no counts.
 */
export function readFirstFree<Value>(root: Page<Value> | undefined): number {
  if (!root || root.start > 0) return 0;
  if (countPage(root) === root.stride * PAGE_WIDTH) return root.stride * PAGE_WIDTH;
  // Every address below `page.start` is occupied and the page itself is not full.
  let page: Page<Value> = root;
  for (;;) {
    if ('values' in page) {
      const free = ~page.mask >>> 0;
      return page.start + 31 - Math.clz32(free & -free);
    }
    let next: Page<Value> | undefined;
    for (let digit = 0; digit < PAGE_WIDTH && !next; digit++) {
      const slotStart = page.start + digit * page.stride;
      const child: Page<Value> | undefined = page.children[digit];
      if (!child || child.start > slotStart) return slotStart;
      const count: number = countPage(child);
      if (count === page.stride) continue;
      if (count === child.stride * PAGE_WIDTH) return child.start + child.stride * PAGE_WIDTH;
      next = child;
    }
    if (!next) throw new Error('A page that is not full has a free slot');
    page = next;
  }
}
