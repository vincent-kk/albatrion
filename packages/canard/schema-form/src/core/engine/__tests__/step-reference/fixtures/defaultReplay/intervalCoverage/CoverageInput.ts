/** Typed addresses and the observable producer channels consumed by the coverage observer. */
export interface CoverageInput {
  readonly load?: unknown;
  readonly canonicalBindings?: {
    readonly installedEdits?: ReadonlyMap<string, unknown>;
    readonly edits: ReadonlyMap<string, unknown>;
  };
  readonly provenance: readonly {
    readonly path: readonly (string | number)[];
  }[];
  readonly invalidatedAncestors: readonly (readonly (string | number)[])[];
}
