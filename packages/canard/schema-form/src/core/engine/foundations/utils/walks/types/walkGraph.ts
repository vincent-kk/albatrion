/** A piece of a declaration: a schema it states in `allOf`, `then`, `else`, `oneOf` or `anyOf`. */
export interface Piece<Node> {
  /** What the piece is: one node for each authored address, whatever leads there. */
  readonly node: Node;
  /** The place of its keyword in the order of the keywords, and its place under the keyword. */
  readonly place: readonly [keyword: number, index: number];
}

/** A declaration where one way to it stands. */
export interface Arrival<Node> {
  /** The declaration that the way leads to. */
  readonly node: Node;
  /** The rank of the way. The target of a `$ref` has the one of the declaration that refers to it. */
  readonly rank: readonly number[];
  /** The references followed at each level of pieces, the outermost first (`WalkGraph.isBareReference`). */
  readonly hops: readonly number[];
  /** Where the declaration stands that this way comes from; absent for one of the address itself. */
  readonly from?: Arrival<Node>;
  /** Its place in that one; absent for the target of a reference. */
  readonly place?: Piece<Node>['place'];
}

/** The declarations of one address. No property or row lies between them, and none leads back to itself. */
export interface WalkGraph<Node> {
  /** Read what the `$ref` of a declaration refers to; undefined without one. */
  readonly readTarget: (node: Node) => Node | undefined;
  /**
   * Tell whether a declaration says nothing but `$ref`. Following that reference is not counted: the declaration has nothing to put
   * in an order, and the ranks that the blueprint holds do not count it either. Absent where every declaration says something.
   */
  readonly isBareReference?: (node: Node) => boolean;
  /** Read the pieces of a declaration that apply when it does, each with everything it refers to. */
  readonly readPieces: (node: Node) => readonly Piece<Node>[];
}
