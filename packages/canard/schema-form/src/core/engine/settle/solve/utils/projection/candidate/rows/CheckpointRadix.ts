import type { RadixNode } from './utils/radix/RadixNode';
import { firstDifference } from './utils/radix/firstDifference';
import { findLeaf } from './utils/radix/findLeaf';
import { firstKey } from './utils/radix/firstKey';
import { countLeaves } from './utils/radix/countLeaves';
import { replaceLeaf } from './utils/radix/replaceLeaf';
import { insertLeaf } from './utils/radix/insertLeaf';
import { radixLeaves } from './utils/radix/radixLeaves';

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
