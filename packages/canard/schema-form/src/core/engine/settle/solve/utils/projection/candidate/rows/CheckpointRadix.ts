/** A leaf keeps one exact UTF-16 key and its installed value. */
interface RadixLeaf<Value> {
  readonly key: string;
  readonly value: Value;
}

/** Compressed binary page at the first differing bit of two UTF-16 keys. */
interface RadixBranch<Value> {
  readonly bit: number;
  readonly left: RadixNode<Value>;
  readonly right: RadixNode<Value>;
  readonly first: string;
  readonly count: number;
}

/** A compressed slot or contributor index without empty branches. */
type RadixNode<Value> = RadixLeaf<Value> | RadixBranch<Value>;

/**
 * Distinguish a UTF-16 digit from the end marker.
 * @param key - Exact typed slot or ordinal key
 * @param bit - Zero-based bit in the 17-bit digit encoding
 * @returns Whether the specified bit routes right.
 */
function rightBit(key: string, bit: number): boolean {
  const unit = Math.floor(bit / 17);
  const digit = unit < key.length ? key.charCodeAt(unit) + 1 : 0;
  return (digit & (1 << (16 - (bit % 17)))) !== 0;
}

/**
 * Locate the first distinguishing bit of two UTF-16 keys.
 * @param left - First exact key
 * @param right - A different exact key
 * @returns The bit where the routes diverge.
 */
function firstDifference(left: string, right: string): number {
  let unit = 0;
  while (unit < left.length && unit < right.length &&
    left.charCodeAt(unit) === right.charCodeAt(unit)) unit++;
  const leftDigit = unit === left.length ? 0 : left.charCodeAt(unit) + 1;
  const rightDigit = unit === right.length ? 0 : right.charCodeAt(unit) + 1;
  return unit * 17 + Math.clz32(leftDigit ^ rightDigit) - 15;
}

/**
 * Follow compressed pages to the potential owner.
 * @param node - Nonempty radix subtree
 * @param key - Exact slot or ordinal key being routed
 * @returns The routed leaf for a subsequent exact-key comparison.
 */
function findLeaf<Value>(node: RadixNode<Value>, key: string): RadixLeaf<Value> {
  while ('bit' in node) node = rightBit(key, node.bit) ? node.right : node.left;
  return node;
}

/**
 * Read the minimum UTF-16 key in a page.
 * @param node - Nonempty radix subtree
 * @returns The lower bound of all keys in the subtree.
 */
function firstKey<Value>(node: RadixNode<Value>): string {
  return 'first' in node ? node.first : node.key;
}

/**
 * Read the exact occupancy of a compressed page.
 * @param node - Nonempty radix subtree
 * @returns The distinct-key count of the subtree.
 */
function countLeaves<Value>(node: RadixNode<Value>): number {
  return 'count' in node ? node.count : 1;
}

/**
 * Combine two occupied child pages.
 * @param bit - First distinguishing bit for the children
 * @param left - Lower child subtree
 * @param right - Upper child subtree
 * @returns A branch with the combined count and least key.
 */
function branch<Value>(
  bit: number,
  left: RadixNode<Value>,
  right: RadixNode<Value>,
): RadixBranch<Value> {
  return {
    bit,
    left,
    right,
    first: firstKey(left),
    count: countLeaves(left) + countLeaves(right),
  };
}

/**
 * Apply a verified replacement or withdrawal.
 * @param node - Subtree containing the verified key
 * @param key - Exact key to edit
 * @param leaf - Replacement leaf or undefined for removal
 * @returns The edited subtree, which is absent if its last leaf was removed.
 */
function replaceLeaf<Value>(
  node: RadixNode<Value>,
  key: string,
  leaf: RadixLeaf<Value> | undefined,
): RadixNode<Value> | undefined {
  if (!('bit' in node)) return leaf;
  if (rightBit(key, node.bit)) {
    const right = replaceLeaf(node.right, key, leaf);
    return right ? branch(node.bit, node.left, right) : node.left;
  }
  const left = replaceLeaf(node.left, key, leaf);
  return left ? branch(node.bit, left, node.right) : node.right;
}

/**
 * Insert an exact new key at its distinguishing bit.
 * @param node - Nonempty subtree in the insertion route
 * @param bit - First bit distinguishing the new leaf from its neighbor
 * @param leaf - New key and installed value
 * @returns The edited subtree sharing untouched pages.
 */
function insertLeaf<Value>(
  node: RadixNode<Value>,
  bit: number,
  leaf: RadixLeaf<Value>,
): RadixNode<Value> {
  const goesRight = rightBit(leaf.key, bit);
  if (!('bit' in node) || node.bit > bit)
    return goesRight ? branch(bit, node, leaf) : branch(bit, leaf, node);
  return rightBit(leaf.key, node.bit)
    ? branch(node.bit, node.left, insertLeaf(node.right, bit, leaf))
    : branch(node.bit, insertLeaf(node.left, bit, leaf), node.right);
}

/**
 * Traverse the complete radix in UTF-16 order.
 * @param root - Root of the occupied directory
 * @param from - Inclusive minimum key, when the caller reads an interval
 * @param until - Exclusive maximum key, when the caller reads an interval
 * @returns A lazy sequence of installed leaves.
 */
function* radixLeaves<Value>(
  root: RadixNode<Value>, from?: string, until?: string,
): Generator<RadixLeaf<Value>> {
  const pending = [root];
  while (pending.length) {
    const node = pending.pop();
    if (!node) return;
    if (until !== undefined && firstKey(node) >= until) continue;
    if ('bit' in node) {
      pending.push(node.right);
      if (from === undefined || from < firstKey(node.right)) pending.push(node.left);
    } else if (from === undefined || node.key >= from) yield node;
  }
}

/** Immutable exact-key index shared by slot heads and ordered contributions. */
export class CheckpointRadix<Value> {
  /**
   * Pin a sealed radix version.
   * @param __root__ - Compressed page root or absence for an empty version
   * @param size - Exact number of keys in the version
   * @returns An exact-key directory sharing its immutable pages.
   */
  constructor(
    private readonly __root__?: RadixNode<Value>,
    readonly size = 0,
  ) {}

  /**
   * Resolve a typed slot or ordinal by its complete key.
   * @param key - Exact key to query
   * @returns The installed value or absence on an exact miss.
   */
  get(key: string): Value | undefined {
    const leaf = this.__root__ && findLeaf(this.__root__, key);
    return leaf?.key === key ? leaf.value : undefined;
  }

  /**
   * Apply one directory edit while sharing untouched pages.
   * @param key - Exact key to edit
   * @param value - Installed value or undefined to withdraw the key
   * @returns The updated version or the same version for an equal edit.
   */
  with(key: string, value: Value | undefined): CheckpointRadix<Value> {
    const root = this.__root__;
    if (!root)
      return value === undefined ? this : new CheckpointRadix({ key, value }, 1);
    const prior = findLeaf(root, key);
    if (prior.key === key) {
      if (Object.is(prior.value, value)) return this;
      return new CheckpointRadix(
        replaceLeaf(root, key, value === undefined ? undefined : { key, value }),
        this.size - Number(value === undefined),
      );
    }
    if (value === undefined) return this;
    return new CheckpointRadix(
      insertLeaf(root, firstDifference(prior.key, key), { key, value }),
      this.size + 1,
    );
  }

  /**
   * Enumerate ordered directory entries.
   * @param from - Inclusive lower key of the requested interval
   * @param until - Exclusive upper key of the requested interval
   * @returns A lazy iterator in UTF-16 key order.
   */
  *entries(from?: string, until?: string): IterableIterator<readonly [string, Value]> {
    if (this.__root__)
      for (const { key, value } of radixLeaves(this.__root__, from, until)) yield [key, value];
  }

  /**
   * Read the least key independently of the visible prefix.
   * @returns The value at that key or absence for an empty directory.
   */
  first(): Value | undefined {
    let node = this.__root__;
    while (node && 'bit' in node) node = node.left;
    return node?.value;
  }

  /**
   * Resolve the last contribution visible in a preorder prefix.
   * @param boundary - Inclusive upper key for the visible prefix
   * @returns The latest visible value or absence when the prefix is empty.
   */
  through(boundary: string): Value | undefined {
    let node = this.__root__;
    if (!node || boundary < firstKey(node)) return undefined;
    while ('bit' in node)
      node = boundary < firstKey(node.right) ? node.left : node.right;
    return node.value;
  }

  /**
   * Count occupied keys in a preorder prefix.
   * @param boundary - Inclusive upper key for the visible prefix
   * @returns The exact distinct-key count through the boundary.
   */
  countThrough(boundary: string): number {
    let node = this.__root__;
    let count = 0;
    if (!node || boundary < firstKey(node)) return 0;
    while ('bit' in node)
      if (boundary < firstKey(node.right)) node = node.left;
      else {
        count += countLeaves(node.left);
        node = node.right;
      }
    return count + 1;
  }
}
