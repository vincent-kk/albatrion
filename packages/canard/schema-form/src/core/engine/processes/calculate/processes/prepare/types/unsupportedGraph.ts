/** A form the computing part does not serve, named by its first unsupported feature. */
export interface UnsupportedGraph {
  /** The short name of the first feature outside the compiled scope, read from `GraphInput` alone. */
  readonly unsupported: string;
}
