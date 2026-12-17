/** Record of a kept subtree set aside at an address slot by the admission of another node type (see `State.asides`). */
export interface Aside {
  /** Address slot the admission happened at. */
  at: number;
  /** Occurrence id of the entering instance. */
  entering: number;
  /** Node type that held the address at operation entry. */
  entry: number;
  /** The set-aside slots in recording order, the address's own first; `sources` and `holders` are parallel to it. */
  readonly slots: number[];
  /** Stored source of each slot of `slots` before the admission. */
  readonly sources: unknown[];
  /** Holder of each slot of `slots` before the admission: a node type, -1 when none. */
  readonly holders: number[];
  /** Array membership suspended until the owning type is committed or restored. */
  arrays?: [occurrence: number, items: number[], count: number][];
}
