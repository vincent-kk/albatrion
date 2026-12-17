import type { ReadInput } from '../../contract/types/graphInput';

/** An authored argument whose binding traverses a recursive region. */
export interface RecursiveRead {
  /** Formula host in this compiled template. */
  readonly host: number;
  /** Relative or root-addressed argument to rebind. */
  readonly read: Exclude<ReadInput, { readonly context: true }>;
}
