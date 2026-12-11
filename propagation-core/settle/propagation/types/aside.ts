/** Record of a kept subtree set aside at an address slot by the admission of another node type (see `Form.asides`). */
export interface Aside {
  /** Address slot the admission happened at. */
  at: number;
  /** Occurrence id of the entering instance. */
  entering: number;
  /** Node type that held the address at operation entry. */
  entry: number;
  /** [slot, source, holder] triples as before the admission, the address's own first. */
  saved: unknown[];
}
