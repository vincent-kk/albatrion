import type { ReadInput } from '../../contract/types/graphInput';
import type { Graph } from './graph';

/** An authored argument whose binding traverses a recursive region. */
export interface RecursiveRead {
  /** Formula host in this compiled template. */
  readonly host: number;
  /** Relative or root-addressed argument to rebind. */
  readonly read: Exclude<ReadInput, { readonly context: true }>;
  /** Cell for each possible start of a relative descent, by the actual ancestor's graph and coordinate. */
  readonly cellsByOrigin?: ReadonlyMap<Graph, ReadonlyMap<number, number>>;
}
