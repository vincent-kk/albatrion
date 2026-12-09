/** One raw schema with its authored location and ownership role. */
export interface AuthoredStoredDeclaration {
  /** Untouched authored schema. */
  readonly schema: Readonly<Record<string, unknown>>;
  /** JSON Pointer to the schema in the authored document. */
  readonly path: string;
  /** Whether its controls belong to the children it introduces. */
  readonly isFragment: boolean;
}
