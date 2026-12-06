/** An exact key whose entry remains immutable when an editor changes its value. */
export interface DirectoryEntry<Value> {
  readonly hash: number;
  readonly key: string;
  readonly value: Value;
}

/** Exact entries of one hash, sorted by their complete UTF-16 keys. */
export interface DirectoryCollision<Value> {
  readonly hash: number;
  readonly entries: readonly DirectoryEntry<Value>[];
}

/** A bitmap node. Each packed slot corresponds to one set digit, in digit order. */
export interface DirectoryNode<Value> {
  readonly owner: object;
  mask: number;
  readonly slots: DirectorySlot<Value>[];
}

/** A slot holds a child node or all the entries for exactly one hash. */
export type DirectorySlot<Value> = DirectoryNode<Value> | DirectoryEntry<Value> | DirectoryCollision<Value>;

/** One editor write. Only insertion or removal of an exact key changes the count. */
export interface DirectoryChange<Value> {
  readonly key: string;
  readonly hash: number;
  readonly value: Value | undefined;
  readonly owner: object;
  sizeDelta: number;
}
