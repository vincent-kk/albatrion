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
export type RadixNode<Value> = RadixLeaf<Value> | RadixBranch<Value>;
