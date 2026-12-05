/** Width of an address digit, shared by internal and leaf pages. */
export const PAGE_WIDTH = 32;

/** A leaf stores one fixed-width set of values. */
interface LeafPage<Value> {
  /** The editor that can still write these cells before publishing its version. */
  readonly owner: object;
  /** Cells at the next PAGE_WIDTH positions. */
  readonly values: (Value | undefined)[];
}

/** A transient writer owns a page until its version is sealed. */
export type Page<Value> = LeafPage<Value> |
  { readonly owner: object; readonly children: (Page<Value> | undefined)[] };

/**
 * Open one leaf without allocating a path.
 * @param page - Top page covering the version's address range
 * @param stride - Number of addresses covered by each root element
 * @param address - Stable ordinal within the addressed store
 * @returns Leaf covering the address, if occupied
 */
function readLeaf<Value>(
  page: Page<Value> | undefined,
  stride: number,
  address: number,
): LeafPage<Value> | undefined {
  if (address >= stride * PAGE_WIDTH || address < 0) return undefined;
  while (page && 'children' in page) {
    page = page.children[Math.floor(address / stride) % PAGE_WIDTH];
    stride /= PAGE_WIDTH;
  }
  return page;
}

/** Last reached leaf of an otherwise immutable addressing directory. */
export interface PageCursor<Value> {
  /** First address covered by the last read or written leaf. */
  block: number;
  /** Page at that block once a path exists. */
  leaf: LeafPage<Value> | undefined;
}

/** Attach a cursor that does not participate in the directory's observed shape. */
export function attachCursor<Value>(directory: object): void {
  Object.defineProperty(directory, '__cursor__', {
    value: { block: -PAGE_WIDTH, leaf: undefined } satisfies PageCursor<Value>,
  });
}

/**
 * Read one address and reuse its leaf for nearby accesses to this version.
 * @param cursor - Local cache of the last accessed page
 * @param root - Directory to follow when the address is outside that page
 * @param stride - Span of one root entry
 * @param address - Requested cell
 * @returns Value installed at the address, when present
 */
export function readAtCursor<Value>(
  cursor: PageCursor<Value>,
  root: Page<Value> | undefined,
  stride: number,
  address: number,
): Value | undefined {
  let digit = address - cursor.block;
  if (digit >= 0 && digit < PAGE_WIDTH) return cursor.leaf?.values[digit];
  if (address < 0) return undefined;
  cursor.leaf = readLeaf(root, stride, address);
  digit = address % PAGE_WIDTH;
  cursor.block = address - digit;
  return cursor.leaf?.values[digit];
}
