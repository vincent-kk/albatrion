/** Width of an address digit, shared by internal and leaf pages. */
const PAGE_WIDTH = 32;

/** A leaf stores one fixed-width set of values. */
interface LeafPage<Value> {
  /** The editor that can still write these cells before publishing its version. */
  readonly owner: object;
  /** Cells at the next PAGE_WIDTH positions. */
  readonly values: (Value | undefined)[];
}

/** A transient writer owns a page until its version is sealed. */
type Page<Value> = LeafPage<Value> |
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
interface PageCursor<Value> {
  /** First address covered by the last read or written leaf. */
  block: number;
  /** Page at that block once a path exists. */
  leaf: LeafPage<Value> | undefined;
}

/** Attach a cursor that does not participate in the directory's observed shape. */
function attachCursor<Value>(directory: object): void {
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
function readAtCursor<Value>(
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

/** A sealed directory over fixed-width address ranges. */
export class PageVersion<Value> {
  /** Cursor into the immutable directory for repeated reads of nearby cells. */
  declare private readonly __cursor__: PageCursor<Value>;

  /**
   * Hold one sealed root and its addressing stride.
   * @param __root__ - Published page root or an unoccupied store
   * @param __stride__ - Span of each root element
   */
  constructor(
    private readonly __root__?: Page<Value>,
    private readonly __stride__ = 1,
  ) {
    attachCursor<Value>(this);
  }

  /**
   * Read an installed value without allocating a path.
   * @param address - Stable ordinal within this store
   * @returns The version's value at that address
   */
  read(address: number): Value | undefined {
    return readAtCursor(this.__cursor__, this.__root__, this.__stride__, address);
  }

  /** Open a writer that shares every page until the writer reaches it. */
  edit(): PageEditor<Value> {
    return new PageEditor(this.__root__, this.__stride__);
  }
}

/** A private page writer. Sealing changes its ownership token for later writes. */
export class PageEditor<Value> {
  private __owner__ = {};
  /** Current leaf in the editor; writes use it only while its owner still matches. */
  declare private readonly __cursor__: PageCursor<Value>;

  /** Token for cells that can still be filled in place by their owning editor. */
  get cellOwner(): object {
    return this.__owner__;
  }

  /**
   * Start from an earlier sealed directory.
   * @param __root__ - Earlier top page
   * @param __stride__ - Earlier span of each root element
   */
  constructor(
    private __root__: Page<Value> | undefined,
    private __stride__: number,
  ) {
    attachCursor<Value>(this);
  }

  /**
   * Read a value including this editor's changes.
   * @param address - Stable ordinal within this store
   * @returns Currently visible value
   */
  read(address: number): Value | undefined {
    return readAtCursor(this.__cursor__, this.__root__, this.__stride__, address);
  }

  /**
   * Write one address, copying at most one page per digit.
   * @param address - Nonnegative safe integer assigned to the occurrence or range element
   * @param value - Complete cell or a tombstone for its withdrawal
   */
  write(address: number, value: Value | undefined): void {
    if (!Number.isSafeInteger(address) || address < 0)
      throw new RangeError('Checkpoint page addresses must be nonnegative safe integers');
    const { block, leaf } = this.__cursor__;
    const digit = address - block;
    if (digit >= 0 && digit < PAGE_WIDTH && leaf?.owner === this.__owner__) {
      leaf.values[digit] = value;
      return;
    }
    while (address >= this.__stride__ * PAGE_WIDTH) {
      const children = new Array<Page<Value> | undefined>(PAGE_WIDTH);
      children[0] = this.__root__;
      this.__root__ = { owner: this.__owner__, children };
      this.__stride__ *= PAGE_WIDTH;
    }
    this.__root__ = this.__write__(this.__root__, this.__stride__, address, value);
  }

  /** Seal the current root. Later writes can only mutate pages under a new token. */
  seal(): PageVersion<Value> {
    const version = new PageVersion(this.__root__, this.__stride__);
    this.__owner__ = {};
    return version;
  }

  /**
   * Write one private path, cloning a page only when its owner differs.
   * @param page - Existing page at the current depth, if occupied
   * @param stride - Span of one child page at that depth
   * @param address - Complete ordinal, from which this depth reads one digit
   * @param value - Cell written at the final digit
   * @returns Owned replacement page
   */
  private __write__(
    page: Page<Value> | undefined,
    stride: number,
    address: number,
    value: Value | undefined,
  ): Page<Value> {
    const digit = Math.floor(address / stride) % PAGE_WIDTH;
    if (stride === 1) {
      const previous = page && 'values' in page ? page.values : undefined;
      const values = page?.owner === this.__owner__ && previous
        ? previous
        : previous?.slice() ?? new Array<Value | undefined>(PAGE_WIDTH);
      values[digit] = value;
      this.__cursor__.block = address - digit;
      return this.__cursor__.leaf = values === previous && page && 'values' in page
        ? page : { owner: this.__owner__, values };
    }
    const previous = page && 'children' in page ? page.children : undefined;
    const children = page?.owner === this.__owner__ && previous
      ? previous
      : previous?.slice() ?? new Array<Page<Value> | undefined>(PAGE_WIDTH);
    children[digit] = this.__write__(children[digit], stride / PAGE_WIDTH, address, value);
    return children === previous && page ? page : { owner: this.__owner__, children };
  }
}
