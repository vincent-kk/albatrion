/** Fields of one frozen preorder occurrence read by the external coverage observer. */
export interface CoverageField {
  readonly source: {
    readonly slot: string;
    readonly path: readonly (string | number)[];
    readonly storage?: string;
  };
  readonly template: { readonly id: number };
  readonly entry?: unknown;
  readonly effective?: unknown;
  readonly isLive: boolean;
  readonly isRequired: boolean;
  readonly hasChildLayout: boolean;
  readonly pointer: string;
  readonly strategy?: string;
  readonly raw?: unknown;
  readonly held?: unknown;
}
