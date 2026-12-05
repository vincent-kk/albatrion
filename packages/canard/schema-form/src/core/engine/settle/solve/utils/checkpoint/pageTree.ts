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
