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

/** 슬롯 결속 · distinguishes the end of a key from an embedded NUL. */
function rightBit(key: string, bit: number): boolean {
  const unit = Math.floor(bit / 17);
  const digit = unit < key.length ? key.charCodeAt(unit) + 1 : 0;
  return (digit & (1 << (16 - (bit % 17)))) !== 0;
}

/** 슬롯 결속 · returns the first distinguishing position of distinct keys. */
function firstDifference(left: string, right: string): number {
  let unit = 0;
  while (unit < left.length && unit < right.length &&
    left.charCodeAt(unit) === right.charCodeAt(unit)) unit++;
  const leftDigit = unit === left.length ? 0 : left.charCodeAt(unit) + 1;
  const rightDigit = unit === right.length ? 0 : right.charCodeAt(unit) + 1;
  return unit * 17 + Math.clz32(leftDigit ^ rightDigit) - 15;
}

/** 슬롯 결속 · finds the routed leaf, whose complete suffix still needs verification. */
function findLeaf<Value>(node: RadixNode<Value>, key: string): RadixLeaf<Value> {
  while ('bit' in node) node = rightBit(key, node.bit) ? node.right : node.left;
  return node;
}

/** 순서 기여 · gives the lower bound of a page's ordered keys. */
function firstKey<Value>(node: RadixNode<Value>): string {
  return 'first' in node ? node.first : node.key;
}

/** 순서 기여 · counts occupied keys in a complete page. */
function countLeaves<Value>(node: RadixNode<Value>): number {
  return 'count' in node ? node.count : 1;
}

/** 슬롯 결속 · seals a compressed binary page and its ordered summary. */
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

/** 슬롯 결속 · replaces or withdraws one verified leaf and collapses unary pages. */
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

/** 슬롯 결속 · inserts the shortest distinguishing branch without copying other pages. */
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

/** 슬롯 결속 · enumerates leaves without retaining any previous editor. */
function* radixLeaves<Value>(root: RadixNode<Value>): Generator<RadixLeaf<Value>> {
  const pending = [root];
  while (pending.length) {
    const node = pending.pop();
    if (!node) return;
    if ('bit' in node) pending.push(node.right, node.left);
    else yield node;
  }
}

/** Immutable exact-key index shared by slot heads and ordered contributions. */
export class CheckpointRadix<Value> {
  /** 슬롯 결속 · owns one compressed root and its distinct-key count. */
  constructor(
    private readonly __root__?: RadixNode<Value>,
    readonly size = 0,
  ) {}

  /** 슬롯 결속 · verifies the routed leaf's complete key. */
  get(key: string): Value | undefined {
    const leaf = this.__root__ && findLeaf(this.__root__, key);
    return leaf?.key === key ? leaf.value : undefined;
  }

  /** 슬롯 결속 · shares untouched pages and returns its own identity for equal edits. */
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

  /** 슬롯 결속 · enumerates ascending UTF-16 leaves when a consumer observes them. */
  *entries(): IterableIterator<readonly [string, Value]> {
    if (this.__root__)
      for (const { key, value } of radixLeaves(this.__root__)) yield [key, value];
  }

  /** 순서 기여 · reads the least key, independent of the current prefix. */
  first(): Value | undefined {
    let node = this.__root__;
    while (node && 'bit' in node) node = node.left;
    return node?.value;
  }

  /** 순서 기여 · reads exactly the last key visible at the supplied boundary. */
  through(boundary: string): Value | undefined {
    let node = this.__root__;
    if (!node || boundary < firstKey(node)) return undefined;
    while ('bit' in node)
      node = boundary < firstKey(node.right) ? node.left : node.right;
    return node.value;
  }

  /** 순서 기여 · counts the live keys without enumerating the prefix. */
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
