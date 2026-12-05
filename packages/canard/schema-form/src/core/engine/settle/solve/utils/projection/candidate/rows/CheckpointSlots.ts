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

/** Head and first insertion coordinate of one slot. */
interface SlotHead {
  readonly address: number;
  readonly order: number;
}

/** Published ReadonlyMap view over immutable slot pages. */
class SlotDirectory extends Map<string, number> {
  /** 슬롯 결속 · pins the immutable index and next insertion coordinate. */
  constructor(readonly index: CheckpointRadix<SlotHead>, readonly nextOrder: number) {
    super();
  }

  /** 슬롯 결속 · exposes the number of occupied keys. */
  get size(): number {
    return this.index.size;
  }

  /** 슬롯 결속 · resolves the head occurrence at one exact slot. */
  get(key: string): number | undefined {
    return this.index.get(key)?.address;
  }

  /** 슬롯 결속 · observes membership through the same head lookup. */
  has(key: string): boolean {
    return this.index.get(key) !== undefined;
  }

  /** 슬롯 결속 · enumerates occupied keys in first-insertion order. */
  *entries(): MapIterator<[string, number]> {
    const entries = [...this.index.entries()].sort(([, a], [, b]) => a.order - b.order);
    for (const [key, { address }] of entries) yield [key, address];
  }

  /** 슬롯 결속 · projects keys from the ordered entries. */
  *keys(): MapIterator<string> {
    for (const [key] of this.entries()) yield key;
  }

  /** 슬롯 결속 · projects heads from the ordered entries. */
  *values(): MapIterator<number> {
    for (const [, address] of this.entries()) yield address;
  }

  /** 슬롯 결속 · enumerates the same entries through the iterable protocol. */
  [Symbol.iterator](): MapIterator<[string, number]> {
    return this.entries();
  }

  /** 슬롯 결속 · supplies the same order and receiver as the map callback. */
  forEach(callback: (value: number, key: string, map: Map<string, number>) => void,
    receiver?: unknown): void {
    for (const [key, value] of this.entries()) callback.call(receiver, value, key, this);
  }
}

/** Slot lookup shared by the selected reading and candidate page versions. */
export class CheckpointSlots {
  private __installed__: SlotDirectory;
  private readonly __edits__ = new Map<string, number | undefined>();

  /** 슬롯 결속 · starts from the prior sealed version and shares every page. */
  constructor(installed?: SlotDirectory) {
    this.__installed__ = installed ?? new SlotDirectory(new CheckpointRadix(), 0);
  }

  /** 슬롯 결속 · reads a head with the editor's current overlay. */
  get(slot: string): number | undefined {
    return this.__edits__.has(slot) ? this.__edits__.get(slot) : this.__installed__.get(slot);
  }

  /** 슬롯 결속 · records the net change relative to the sealed version. */
  set(slot: string, ordinal: number | undefined): void {
    if (ordinal === this.__installed__.get(slot)) this.__edits__.delete(slot);
    else this.__edits__.set(slot, ordinal);
  }

  /** 슬롯 결속 · installs changed heads without cloning the directory. */
  finish(): SlotDirectory {
    if (this.__edits__.size === 0) return this.__installed__;
    let { index, nextOrder } = this.__installed__;
    for (const [slot, address] of this.__edits__) {
      const prior = index.get(slot);
      index = index.with(slot, address === undefined ? undefined : {
        address,
        order: prior?.order ?? nextOrder++,
      });
    }
    this.__edits__.clear();
    return this.__installed__ = new SlotDirectory(index, nextOrder);
  }
}


/** One eligible contribution at an exact preorder position. */
interface Contribution<Value> {
  readonly key: string;
  readonly value: Value;
  readonly preferred: boolean;
  readonly ordinal: string;
}

/** All occurrences of one key and its live winners. */
interface Contributors<Value> {
  readonly all: CheckpointRadix<Contribution<Value>>;
  readonly preferred: CheckpointRadix<Contribution<Value>>;
}

/** 순서 기여 · sorts safe numeric positions by their UTF-16 representation. */
function ordinalKey(ordinal: number): string {
  return String(ordinal).padStart(16, '0');
}

/** A sealed winner map and its editor for a newly visited preorder prefix. */
export class PreorderContributors<Value> extends Map<string, Value> {
  private __keys__: CheckpointRadix<Contributors<Value>>;
  private __positions__: CheckpointRadix<Contribution<Value>>;
  private __firsts__: CheckpointRadix<string>;
  private readonly __priorLength__: number;
  private __ordinal__ = -1;
  private __boundary__ = '';
  private __pending__ = false;

  /** 순서 기여 · opens an empty visible prefix over shared prior pages. */
  constructor(previous?: PreorderContributors<Value>, visible = false) {
    super();
    this.__keys__ = previous?.__keys__ ?? new CheckpointRadix();
    this.__positions__ = previous?.__positions__ ?? new CheckpointRadix();
    this.__firsts__ = previous?.__firsts__ ?? new CheckpointRadix();
    this.__priorLength__ = (previous?.__ordinal__ ?? -1) + 1;
    if (visible && previous) {
      this.__ordinal__ = previous.__ordinal__;
      this.__boundary__ = previous.__boundary__;
    }
  }

  /** 순서 기여 · advances the frontier once for the next visited occurrence. */
  enter(): void {
    if (this.__pending__) this.__record__(undefined);
    this.__ordinal__++;
    this.__pending__ = true;
  }

  /** 순서 기여 · installs one contribution, retaining dormant alternates. */
  set(key: string, value: Value, preferred = true): this {
    this.__record__({
      key,
      value,
      preferred,
      ordinal: ordinalKey(this.__ordinal__),
    });
    return this;
  }

  /** 순서 기여 · discards contributions beyond the final visited prefix. */
  finish(): this {
    if (this.__pending__) this.__record__(undefined);
    for (let next = this.__ordinal__ + 1; next < this.__priorLength__; next++)
      this.__replaceAt__(ordinalKey(next), undefined);
    return this;
  }

  /** 순서 기여 · pins a prefix before its editor resumes projection. */
  snapshot(): PreorderContributors<Value> {
    return new PreorderContributors(this, true);
  }

  /** 순서 기여 · exposes the exact number of distinct keys in the current prefix. */
  get size(): number {
    return this.__firsts__.countThrough(this.__boundary__);
  }

  /** 순서 기여 · uses the latest live occurrence or the first dormant occurrence. */
  get(key: string): Value | undefined {
    const bucket = this.__keys__.get(key);
    if (!bucket) return undefined;
    const first = bucket.all.first();
    if (!first || first.ordinal > this.__boundary__) return undefined;
    return (bucket.preferred.through(this.__boundary__) ?? first).value;
  }

  /** 순서 기여 · tests occupancy even when the map's value can be undefined. */
  has(key: string): boolean {
    const first = this.__keys__.get(key)?.all.first();
    return first !== undefined && first.ordinal <= this.__boundary__;
  }

  /** 순서 기여 · enumerates distinct keys at their first live position. */
  *keys(): MapIterator<string> {
    for (const [ordinal, key] of this.__firsts__.entries()) {
      if (ordinal > this.__boundary__) return;
      yield key;
    }
  }

  /** 순서 기여 · enumerates winners in first-insertion order. */
  *entries(): MapIterator<[string, Value]> {
    for (const key of this.keys()) {
      const bucket = this.__keys__.get(key);
      const winner = bucket?.preferred.through(this.__boundary__) ?? bucket?.all.first();
      if (!winner) throw new Error('Missing preorder contribution');
      yield [key, winner.value];
    }
  }

  /** 순서 기여 · visits current values in the same order as their keys. */
  *values(): MapIterator<Value> {
    for (const [, value] of this.entries()) yield value;
  }

  /** 순서 기여 · matches explicit entry enumeration. */
  [Symbol.iterator](): MapIterator<[string, Value]> {
    return this.entries();
  }

  /** 순서 기여 · supplies winners in map order with the bound receiver. */
  forEach(callback: (value: Value, key: string, map: Map<string, Value>) => void,
    receiver?: unknown): void {
    for (const [key, value] of this.entries()) callback.call(receiver, value, key, this);
  }

  /** 순서 기여 · opens an occurrence in the visible map after installing its fact. */
  private __record__(next: Contribution<Value> | undefined): void {
    this.__boundary__ = next?.ordinal ?? ordinalKey(this.__ordinal__);
    this.__replaceAt__(this.__boundary__, next);
    this.__pending__ = false;
  }

  /** 순서 기여 · shares all pages when an occurrence supplies the same fact. */
  private __replaceAt__(position: string, next: Contribution<Value> | undefined): void {
    const previous = this.__positions__.get(position);
    if (previous?.key === next?.key && previous?.preferred === next?.preferred &&
      Object.is(previous?.value, next?.value)) return;
    if (previous && previous.key !== next?.key)
      this.__replaceKey__(previous.key, position, undefined);
    if (next) this.__replaceKey__(next.key, position, next);
    this.__positions__ = this.__positions__.with(position, next);
  }

  /** 순서 기여 · changes the first occurrence index only when its owner changes. */
  private __replaceKey__(key: string, position: string, next: Contribution<Value> | undefined): void {
    const prior = this.__keys__.get(key);
    const oldAll = prior?.all ?? new CheckpointRadix<Contribution<Value>>();
    const oldPreferred = prior?.preferred ?? oldAll;
    const all = oldAll.with(position, next);
    const eligible = next?.preferred ? next : undefined;
    const preferred = oldPreferred === oldAll && next === eligible
      ? all : oldPreferred.with(position, eligible);
    const formerFirst = oldAll.first()?.ordinal;
    const changedFirst = all.first()?.ordinal;
    if (formerFirst !== changedFirst) {
      if (formerFirst !== undefined) this.__firsts__ = this.__firsts__.with(formerFirst, undefined);
      if (changedFirst !== undefined) this.__firsts__ = this.__firsts__.with(changedFirst, key);
    }
    this.__keys__ = this.__keys__.with(key, all.size ? { all, preferred } : undefined);
  }
}
