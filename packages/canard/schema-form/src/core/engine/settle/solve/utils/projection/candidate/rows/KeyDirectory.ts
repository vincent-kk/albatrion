import { hashDirectoryKey } from './utils/directory/hashDirectoryKey';
import { readDirectoryEntry } from './utils/directory/readDirectoryEntry';
import { readDirectoryEntries } from './utils/directory/readDirectoryEntries';
import { writeDirectoryNode } from './utils/directory/writeDirectoryNode';
import type { DirectoryNode } from './utils/directory/DirectorySlot';

/**
 * Sealed exact-key buckets of one contributor channel. Root shape depends only
 * on distinct hashes; a sealed version shares immutable nodes with its editors.
 */
export class KeyDirectory<Value> {
  /**
   * Pin the directory after a seal.
   * @param __root__ - Canonical trie root, absent for an empty directory
   * @param size - Number of exact keys, including the individual colliding keys
   */
  constructor(
    private readonly __root__?: DirectoryNode<Value>,
    readonly size = 0,
  ) {}

  /**
   * Look up one exact key.
   * @param key - UTF-16 pointer key
   * @returns Its installed bucket, or undefined on an exact miss
   */
  get(key: string): Value | undefined {
    return readDirectoryEntry(this.__root__, key)?.value;
  }

  /** @returns All exact keys and buckets in trie order, used without an ordering contract. */
  entries(): IterableIterator<readonly [string, Value]> {
    return readDirectoryEntries(this.__root__);
  }

  /** @returns An editor with a fresh owner and this version's sealed root. */
  edit(): DirectoryEditor<Value> {
    return new DirectoryEditor(this.__root__, this.size);
  }
}

/** One owner per edit; only its nodes may be changed in place. */
class DirectoryEditor<Value> {
  private __owner__: object | undefined = {};

  /** @param __root__ - Initial sealed root. @param __size__ - Number of exact keys in it. */
  constructor(
    private __root__: DirectoryNode<Value> | undefined,
    private __size__: number,
  ) {}

  /** @returns The number of exact keys currently held, including hash collisions. */
  get size(): number {
    return this.__size__;
  }

  /** @param key - Exact key. @returns Its current value or an exact miss. */
  get(key: string): Value | undefined {
    return readDirectoryEntry(this.__root__, key)?.value;
  }

  /**
   * Install a value or remove an exact key without mutating another owner's nodes.
   * @param key - Exact UTF-16 key
   * @param value - New bucket, or undefined to remove it
   */
  write(key: string, value: Value | undefined): void {
    const owner = this.__owner__;
    if (!owner) throw new Error('Cannot write a sealed key directory editor');
    const change = { key, hash: hashDirectoryKey(key), value, owner, sizeDelta: 0 };
    this.__root__ = writeDirectoryNode(this.__root__, change, 0);
    this.__size__ += change.sizeDelta;
  }

  /** @returns A sealed snapshot and discards the capability to write its nodes. */
  seal(): KeyDirectory<Value> {
    if (!this.__owner__) throw new Error('Cannot seal a key directory editor twice');
    this.__owner__ = undefined;
    return new KeyDirectory(this.__root__, this.__size__);
  }
}
